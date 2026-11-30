`matrix(el, options?)` metni bir hacker filmindeki "dijital yağmur" gibi açar: her karakter önce parlayan yeşil bir glif
(yarım genişlikli katakana ve rakamlar) olarak belirir, titrer, sonra kendi yazı renginde gerçek harfine dönüşür.

## Ne zaman kullanılır

- Siber, terminal ya da "erişim verildi" tarzı başlık: **matrix**.
- Aynı fikir yalın sıfır ve birlerle: **decode**. Baştan beri tüm karakterler görünür, yeşil yok: **scramble**.
- Bozuk glifler yerine mekanik pano: **splitFlap**.

## Nasıl çalışır

`matrix` metni karakterlere böler ve hareket motorunun saatinde tek bir 0..1 değeri çalıştırır. Sıra rastgeledir
(varsayılan `from: "random"`). Her karakterin bir çözülme zamanı vardır; ondan önceki sürenin yaklaşık %35'inde
"yanıktır": görünür, `ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789` içinden rastgele bir glif gösterir (yaklaşık 50 ms'de bir değişir),
`#22c55e` renginde ve yeşil `text-shadow` parlamasıyla. Bundan önce gizlidir (`visibility: hidden`, yani yer kaplar),
sonrasında gerçek harf normal renkte görünür. Karakterler kendi genişliklerine sabitlendiğinden düzen kaymaz.
Varsayılanlar: 1800 ms, `"linear"`. Sonunda düz metin geri gelir (`keep` false). Metnin erişilebilir kopyasına
dokunulmaz.

Seçenekler: `chars` (yanıkken kullanılan glifler) ve ortak `TextOptions` (`duration`, `easing`, `delay`, `from`, `out`,
`essential`); `stagger` etkisizdir. `TextAnimation` döndürür. Azaltılmış harekette gerçek metne atlar.

## Örnek

```ts
import { matrix } from "march/motion/text";

const title = document.querySelector<HTMLElement>(".terminal-title")!;
title.style.fontFamily = "ui-monospace, monospace";

// Resolve left to right instead of randomly, and a bit slower
matrix(title, { from: "start", duration: 2400 });
```

## Sık yapılan hatalar

- Glif renginin temanızı izlemesini beklemek: yeşil sabittir (`#22c55e`). Yalnızca çözülmüş metin kendi rengini korur.
- Orantılı yazı tipi: sabit genişlikler satırı oynatmaz ama filme en yakın görüntüyü tek aralıklı yazı tipi verir.
