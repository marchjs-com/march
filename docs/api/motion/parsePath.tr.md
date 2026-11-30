`parsePath(d)`, bir SVG yolunun `d` özniteliğini (`"M10 10 L50 10 C ..."`) okur ve komutlarının listesini, her birinin
sayılarıyla verir: `{ c: "L", v: [50, 10] }`. Hareket modülündeki her yol yardımcısının (`pathLength`, `pathSampler`,
`morphPath`, `followPath`) ilk adımıdır ve düz kod olarak çalışır: DOM ya da SVG elemanı gerekmez; yani bir worker'da, testte
ya da sunucuda da kullanılabilir.

Araçlar için dışa açılmış bir iç yapı taşıdır. Uzunluk, yol üzerindeki nokta ve dönüşüm için aşağıdaki üst seviye
fonksiyonları kullan.

## Ne zaman kullanılır

- Bir yol aracı (düzenleyici, dönüştürücü, özel animasyon) yazıyorsun ve komutlara veri olarak ihtiyacın var: **parsePath**.
- Yolun uzunluğu: **pathLength**. Üzerindeki nokta ve açı: **pathSampler**. Bir elemanı üzerinde yürütmek: `followPath`.
  Bir yolu başkasına dönüştürmek: `morphPath`.

## Nasıl çalışır

Yol metni, her biri sayılarla devam eden harflerden (komutlar) oluşur. Fonksiyon onu hoşgörülü bir düzenli ifadeyle böler:
büyük harf (mutlak) ya da küçük harf (göreli) `M L H V C S Q T A Z` harfleri ve arkalarındaki sayılar (`-5`, `.5`, `1e3`;
boşluk ya da virgülle ayrılmış). Her komut sabit sayıda sayı alır (M, L, T: 2; H, V: 1; C: 6; S, Q: 4; A: 7; Z: hiç).
Bir komutun gereğinden çok sayısı varsa SVG biçiminin izin verdiği gibi tekrarlanır: `L 1 2 3 4` iki `L` parçasına
dönüşür. `M`'den sonraki fazla çiftler `L`, `m`'den sonrakiler `l` olur; SVG böyle tanımlar.

Başka hiçbir şey dönüştürülmez: göreli komutlar göreli kalır (`c: "l"`) ve hesabı sen yaparsın, eğriler de eğri kalır
(`flatten` onları noktalara çevirir). Bilinmeyen metin yok sayılır ve doğrulama yapılmaz.

## Parametreler

- `d` - yol verisi metni.

## Dönüş değeri

`{ c: string, v: number[] }` dizisi: komut harfi (büyük/küçük harf korunur) ve sayıları. `Z`'nin `v`'si boştur.

## Örnek

```ts
import { parsePath } from "march/motion";

const segs = parsePath("M0 0 L10 0 20 10 z");
// [
//   { c: "M", v: [0, 0] },
//   { c: "L", v: [10, 0] },
//   { c: "L", v: [20, 10] },   // the implicit repeat is now explicit
//   { c: "z", v: [] },
// ]

// do two paths have the same shape structure (so they can be morphed number by number)?
const a = parsePath("M0 0 L10 10 L0 10 Z");
const b = parsePath("M5 5 L20 20 L5 20 Z");
const same = a.length === b.length && a.every((s, i) => s.c === b[i]!.c && s.v.length === b[i]!.v.length);
```

## Sık yapılan hatalar

- Mutlak koordinat beklemek: göreli komutlar yazıldığı gibi döner. Geçerli noktayı kendin izle ya da bunları çözen
  `flatten` / `pathSampler` kullan.
- Yay bayraklarını ayırıcısız yazmak (`a1 1 0 011 1`, bazı araçların ürettiği sıkışık biçim): bayraklar sonraki sayının parçası
  olarak okunur. Sayılar arasına boşluk ya da virgül koy.
- Sonucu doğrulanmış saymak: bozuk metin hata değil, eksik ya da tuhaf parçalar üretir.
