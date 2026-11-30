`odometer(el, options?)` bir sayının her rakamını mekanik bir sayacın çarkları gibi döndürür: her rakam, doğru rakam
pencereye gelene dek yukarı kayan uzun bir sayı sütununun içindedir. Rakam olmayanlar (virgül, para birimi işareti,
harfler) yerinde kalır.

## Ne zaman kullanılır

- Gelişte "tık tık dönmesi" gereken yıl, sayaç, fiyat ya da skor: **odometer**.
- Yumuşakça sayan, yerele göre biçimli sayı (0'dan "12.500"e): **counter**.
- Harflerden geçip dönen karakterler: **splitFlap**.

## Nasıl çalışır

`odometer` metni her zaman karakterlere böler (`by`'ı yok sayar). Tek rakam olan her karakter için içine 20 sayılık bir
sütun kurar (0-9 iki kez); sütun bir satır boyunda bir pencereye kırpılır (`height: 1.2em`, `overflow: hidden`) ve
`translateY` ile `0em`'den `-(10 + rakam) * 1.2em`'e kaydırılır. Yani her rakam 0'da başlar, en az bir tam çark
döndükten sonra gerçek değerinde biter; 7, 0'dan daha uzağa döner. Karakterler sondan başlayarak kademelenir
(`from: "end"`): birler basamağı önce, baştaki rakam en son. Varsayılanlar: 1800 ms, `"expo"` easing, 90 ms gecikme.
Sonunda düz metin geri gelir (`keep` false); `{ out: true }` geriye oynatır ve çarkları 0'da bırakır. Sayının
erişilebilir kopyasına dokunulmaz; ekran okuyucu çarkları değil "2026"yı duyar.

Seçenekler ortak `TextOptions`'tır (`duration`, `stagger`, `easing`, `delay`, `from`, `out`, `essential`).
`TextAnimation` döndürür. Azaltılmış harekette sayı anında görünür.

## Örnek

```ts
import { odometer } from "march/motion/text";

const year = document.querySelector<HTMLElement>(".year")!;
year.textContent = "2026";

// Start from the left digit instead, and slow down
odometer(year, { from: "start", duration: 2400, stagger: 120 });
```

## Sık yapılan hatalar

- Özel bir başlangıç değerinden saymayı beklemek: çarklar her zaman 0'dan başlar. Bunun için `start` verilen `counter`
  kullanın.
- Orantılı rakamlı yazı tipi: rakamlar farklı genişlikte olur, sütunlar kayar. `font-variant-numeric: tabular-nums`
  tercih edin.
- Rakam içermeyen metinde kullanmak: görünür hiçbir şey yapmaz.
