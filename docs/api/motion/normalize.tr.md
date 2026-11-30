`normalize(frames)`, `animate`'in kabul ettiği iki biçimdeki anahtar karelerden birini, canlandırılan her özellik için tek
bir düz ize çevirir: o özelliğin ofsetleri (0 ile 1 arası konumlar), değerleri ve yumuşatmaları. Motorun her
animasyonda attığı ilk adımdır; ardından izler tipli dizilere derlenir (ya da tarayıcının Web Animations API'sine verilir).

Kendi sürücünü, aracını ya da animasyon denetçini yazanlar için dışa açılmış bir iç yapı taşıdır. Uygulama kodunda
anahtar kareleri `animate()` ya da `timeline().add()`'e verirsin, bunu hiç çağırmazsın.

## Ne zaman kullanılır

- `animate` ile aynı anahtar kareleri okuyan bir şey yazıyorsun (anahtar kare düzenleyici, hata ayıklama paneli):
  **normalize**.
- Canlandıran her şey için: **animate**, **timeline**, **animateValue**.

## Nasıl çalışır

İki girdi biçimi anlaşılır:

- Kare dizisi: `[{ opacity: 0 }, { opacity: 1, offset: 0.8 }]`. `offset`'siz kareler eşit dağıtılır (ofsetli iki kare
  arasındaki kare boşluğun ortasını alır).
- Özellik temelli nesne: `{ opacity: [0, 1], transform: ["none", "scale(2)"] }`. Tek değerli (dizi olmayan) özellik
  yalnızca o değeri taşır; liste eşit dağıtılır ya da bir ofset dizisi verirsen o konumlara konur.

`offset`, `easing` ve `composite` anahtarları özellik değildir. Bir karenin `easing`'i o karenin değerleriyle saklanır ve o
kareden sonrakine kadar kullanılır. Özellik temelli biçimde `easing` tek değer ya da dizi olabilir.

Bir özellik 0 ofsetinde başlamıyorsa değeri `null` ("şu anki değeri al") olan bir başlangıç girdisi eklenir; 1'deki
eksik bitiş için de aynısı. `null`, iz derlenirken hedefin o an sahip olduğu değerle değiştirilir. Özellik temelli
biçimde tipli dizi tek bir değer (vektör) sayılır, normal dizi ise anahtar kare değerleri listesi demektir.

## Parametreler

- `frames` - kare nesnelerinden oluşan dizi ya da özellikten değere (veya değer listesine) bir nesne.

## Dönüş değeri

Her özellik için bir `{ prop, offsets, values, eases }` içeren dizi. Üç dizinin uzunluğu aynıdır.

## Örnek

```ts
import { normalize } from "march/motion";

const tracks = normalize([
  { opacity: 0, transform: "translateY(20px)" },
  { opacity: 1, offset: 0.6 },
  { transform: "none" },
]);
// opacity:   offsets [0, 0.6, 1], values [0, 1, null]  (the end value is filled in later)
// transform: offsets [0, 1],      values ["translateY(20px)", "none"]
console.log(tracks.map((t) => `${t.prop}: ${t.offsets.join(", ")}`));
```

## Sık yapılan hatalar

- `offset` ya da `easing`'i özellik temelli nesnenin içine elemanın özelliğiymiş gibi koymak: bunlar anahtar karelerin
  zamanlamasını belirler.
- `null` değerlerin çözülmüş olmasını beklemek: etki izlerini derlerken hedeften doldurulurlar.
- `animate` için anahtar kareleri hazırlamak amacıyla uygulama kodunda çağırmak: `animate` bunu zaten yapar.
