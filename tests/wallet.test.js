import test from "node:test";
import assert from "node:assert/strict";

import {
  WORDLIST,
  base58Decode,
  base58Encode,
  checkMnemonicWords,
  deriveEd25519Slip10,
  deriveSolanaAccount,
  entropyToMnemonic,
  generateMnemonic,
  mnemonicToSeed,
  normalizeMnemonic,
  parseHardenedPath,
  pickVerificationWords,
  verifyMnemonic
} from "../src/wallet/wallet-core.js";
import { decryptVault, encryptVault, validatePin } from "../src/wallet/vault.js";

const CANONICAL = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const hex = (bytes) => Buffer.from(bytes).toString("hex");

/* ----------------------------- kelime listesi ----------------------------- */

test("BIP-39 kelime listesi 2048 kelime, alfabetik ve tekil", () => {
  assert.equal(WORDLIST.length, 2048);
  assert.equal(WORDLIST[0], "abandon");
  assert.equal(WORDLIST[2047], "zoo");
  assert.equal(new Set(WORDLIST).size, 2048);
  const sorted = [...WORDLIST].sort();
  assert.deepEqual(sorted, WORDLIST);
});

/* ----------------------------- BIP-39 ----------------------------- */

test("entropi -> cümle dönüşümü resmi vektörle uyuşur", async () => {
  assert.equal(await entropyToMnemonic(new Uint8Array(16)), CANONICAL);
  const mnemonic24 = await entropyToMnemonic(new Uint8Array(32));
  assert.equal(mnemonic24.split(" ").length, 24);
});

test("normalizeMnemonic boşluk ve büyük harfi temizler", () => {
  assert.equal(normalizeMnemonic("  ABANDON   abandon\nabout  "), "abandon abandon about");
  assert.equal(normalizeMnemonic(null), "");
});

test("geçerli cümle doğrulanır", async () => {
  assert.equal((await verifyMnemonic(CANONICAL)).ok, true);
  const generated = await generateMnemonic();
  assert.equal(generated.split(" ").length, 12);
  assert.equal((await verifyMnemonic(generated)).ok, true);
});

test("hatalı kontrol basamağı reddedilir", async () => {
  const broken = CANONICAL.replace(/about$/, "abandon");
  const result = await verifyMnemonic(broken);
  assert.equal(result.ok, false);
  assert.equal(result.code, "bad_checksum");
});

test("listedeki olmayan kelime ve yanlış kelime sayısı reddedilir", () => {
  const unknown = checkMnemonicWords(CANONICAL.replace(/about$/, "zzzz"));
  assert.equal(unknown.ok, false);
  assert.deepEqual(unknown.unknownWords, ["zzzz"]);

  const short = checkMnemonicWords("abandon abandon abandon");
  assert.equal(short.ok, false);
  assert.match(short.errors.join(" "), /12 ya da 24/);
});

test("BIP-39 tohum vektörü (TREZOR parolası) doğru", async () => {
  const seed = await mnemonicToSeed(CANONICAL, "TREZOR");
  assert.equal(seed.length, 64);
  assert.equal(
    hex(seed),
    "c55257c360c07c72029aebc1b53c05ed0362ada38ead3e3e9efa3708e53495531f09a6987599d18264c1e1c92f2cf141630c7a3c4ab7c81b2f001698e7463b04"
  );
});

test("aynı cümle her zaman aynı tohumu üretir", async () => {
  const first = await mnemonicToSeed(CANONICAL);
  const second = await mnemonicToSeed("  " + CANONICAL.toUpperCase() + " ");
  assert.equal(hex(first), hex(second));
  assert.notEqual(hex(first), hex(await mnemonicToSeed(CANONICAL, "baska")));
});

/* ----------------------------- SLIP-0010 ----------------------------- */

test("SLIP-0010 ed25519 resmi vektörü (m/0') doğru", async () => {
  const seed = new Uint8Array([...Array(16).keys()]);
  const { key, chainCode } = await deriveEd25519Slip10(seed, "m/0'");
  assert.equal(hex(key), "68e0fe46dfb67e368c75379acec591dad19df3cde26e63b93a8e704f1dade7a3");
  assert.equal(hex(chainCode), "8b59aa11380b624e81507a27fedda59fea6d0b779a778918a2fd3590e16e9c69");
});

test("yol ayrıştırma sertleştirme ve hataları denetler", () => {
  assert.deepEqual(parseHardenedPath("m/44'/501'/0'/0'"), [44, 501, 0, 0]);
  assert.deepEqual(parseHardenedPath("m/44h/501H"), [44, 501]);
  assert.throws(() => parseHardenedPath("m/44/501"), /sertleştirilmiş/);
  assert.throws(() => parseHardenedPath("m/"), /en az bir adım/);
  assert.throws(() => parseHardenedPath("44'/501'"), /m\//);
});

/* ----------------------------- base58 ----------------------------- */

test("base58 kodlama ve çözme simetrik", () => {
  assert.equal(base58Encode(new Uint8Array(32)), "1".repeat(32));
  assert.deepEqual([...base58Decode("1".repeat(32))], [...new Uint8Array(32)]);

  const bytes = new Uint8Array([0, 0, 1, 2, 3, 250, 255]);
  assert.deepEqual([...base58Decode(base58Encode(bytes))], [...bytes]);

  assert.equal(base58Encode(new Uint8Array([0])), "1");
  assert.equal(base58Encode(new Uint8Array([])), "");
  assert.throws(() => base58Decode("0OIl"), /base58/);
});

test("pickVerificationWords benzersiz ve aralık içinde kelime seçer", () => {
  const queue = [5, 5, 2, 11];
  const fakeRandom = (buffer) => {
    buffer[0] = queue.shift() ?? 0;
    return buffer;
  };
  const picked = pickVerificationWords(CANONICAL, 3, fakeRandom);
  assert.equal(picked.length, 3);
  assert.deepEqual(picked.map((item) => item.index), [2, 5, 11]);
  for (const item of picked) {
    assert.equal(CANONICAL.split(" ")[item.index], item.word);
  }
});

/* ----------------------------- Solana ----------------------------- */

let supportsEd25519 = true;
try {
  await deriveSolanaAccount(new Uint8Array(64).fill(7));
} catch (error) {
  supportsEd25519 = error.code !== "no_ed25519";
}

test("Solana hesabı deterministik türetilir", { skip: supportsEd25519 ? false : "ortam ed25519 desteklemiyor" }, async () => {
  const seed = await mnemonicToSeed(CANONICAL);
  const first = await deriveSolanaAccount(seed);
  const second = await deriveSolanaAccount(seed);

  assert.equal(first.address, second.address);
  assert.equal(first.path, "m/44'/501'/0'/0'");
  assert.equal(first.publicKey.length, 32);
  assert.equal(first.secretKey.length, 64);
  assert.deepEqual([...first.secretKey.slice(32)], [...first.publicKey]);
  assert.ok(first.address.length >= 32 && first.address.length <= 44);
  assert.match(first.address, /^[1-9A-HJ-NP-Za-km-z]+$/);
  assert.deepEqual([...base58Decode(first.address)], [...first.publicKey]);

  const otherAccount = await deriveSolanaAccount(seed, { account: 1 });
  assert.notEqual(otherAccount.address, first.address);
});

/* ----------------------------- kasa ----------------------------- */

test("PIN kuralları", () => {
  assert.equal(validatePin("123456").ok, true);
  assert.equal(validatePin("12345678").ok, true);
  assert.equal(validatePin("12345").ok, false);
  assert.equal(validatePin("111111").ok, false);
  assert.equal(validatePin("abcdef").ok, false);
});

test("kasa şifreler ve doğru PIN ile çözer, yanlış PIN reddedilir", async () => {
  const vault = await encryptVault({ mnemonic: CANONICAL, address: "TestAdres123" }, "123456");

  assert.equal(vault.version, 1);
  assert.equal(vault.address, "TestAdres123");
  assert.ok(vault.kdf.iterations >= 100000);
  assert.ok(vault.cipher.data.length > 0);
  assert.equal(
    Buffer.from(vault.cipher.data, "base64").toString("utf8").includes("abandon"),
    false,
    "şifreli gövde cümleyi açık metin olarak içermemeli"
  );

  const opened = await decryptVault(vault, "123456");
  assert.equal(opened.mnemonic, CANONICAL);
  assert.equal(opened.address, "TestAdres123");

  await assert.rejects(() => decryptVault(vault, "999999"), /PIN hatalı/);
});

test("her kasa farklı tuz ve IV kullanır", async () => {
  const a = await encryptVault({ mnemonic: CANONICAL }, "123456");
  const b = await encryptVault({ mnemonic: CANONICAL }, "123456");
  assert.notEqual(a.kdf.salt, b.kdf.salt);
  assert.notEqual(a.cipher.iv, b.cipher.iv);
  assert.notEqual(a.cipher.data, b.cipher.data);
});
