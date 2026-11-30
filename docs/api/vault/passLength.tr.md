`passLength(passphrase)`, bir parolanın kaç karakter olduğunu kasanın saydığı şekilde döndürür: Unicode NFC
normalizasyonundan sonra, kod noktası başına bir. Yani `e` artı birleşik aksan olarak yazılmış `"é"` 1'dir ve bir emoji
`string.length`'in dediği gibi 2 değil, 1'dir.

## Ne zaman kullanılır

- Kullanıcı kayıtlı parolanın uzunluğu kadar karakter yazdığı anda kendiliğinden gönderen bir kilit açma formu:
  `passLength(input)` ile `vault.info().length`'i karşılaştırın. Kasa `rememberLength` açıkken (varsayılan)
  oluşturulduysa bu değer vardır.
- Parola seçilirken `minLength`'i gözeterek "7 / 10" göstermek (`minLength` de aynı şekilde sayar; gösterdiğin sayı
  denetimle uyuşur).

Sıradan kodda nadiren gerekir: `create` ve `unlock` metni zaten kendileri normalize eder.

## Parametre ve sonuç

- `passphrase` — metin.
- `number` döndürür: NFC sonrası karakter sayısı.

## Örnek

```ts
import { createVault, passLength } from "march/vault";

const vault = createVault();

// Called on every input event of the unlock field.
export async function onType(text: string): Promise<void> {
  const expected = vault.info().length; // undefined when the length was not kept
  if (expected && passLength(text) === expected) {
    const ok = await vault.unlock(text);
    if (!ok) console.log("wrong passphrase");
  }
}
```

## Sık yapılan hatalar

- Aynı denetim için `text.length` kullanmak: UTF-16 birimi sayar ve normalize etmez; aksan ve emojide uyuşmaz.
- Uzunluk bilinmiyorken her tuşta kilit açmayı denemek: her yanlış deneme yavaşlatma sayacına eklenir.
