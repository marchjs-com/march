`GradientEditor`, kişinin elle bir CSS gradyanı kurmasını sağlar ve sana hazır CSS değerini verir. Türü seçer (linear, radial
ya da conic), açı kadranını çevirir, renk çubuğuna tıklayıp renk durakları ekler, durakları sürükleyerek taşır ve seçili
durağın rengini tam bir `ColorPicker` ile düzenler. Büyük bir önizleme sonucu gösterir, hazır gradyanlar hızlı başlangıç
verir, CSS kopyalanabilir. Bir metin sinyaline bağlarsın; geri aldığın şey standart bir `linear-gradient(...)`,
`radial-gradient(...)` ya da `conic-gradient(...)` metnidir.

## Ne zaman kullanılır

- Kişi bir arka planı, afişi ya da grafik dolgusunu gradyan olarak tasarlamalı.
- Tek düz renk için: **ColorPicker**. Seçilecek sabit bir hazır gradyan kümesi için: **Swatch** düğmeleri göster.
- Kodda gradyanla çalışmak için (duraklarını okumak, renk hesaplamak, CSS yazmak) `parseGradient`, `gradientCss` ve
  `colorAt` yardımcılarını kullan; editörün kendisi bunların üzerine kuruludur.

## Nasıl çalışır

Değer CSS metnidir. İçeride editör onu `{ type, angle, stops }` olarak ayrıştırır (`parseGradient`) ve `gradientCss` ile geri
yazar; yani okuduğun şey her zaman editörün normalleştirilmiş biçimidir. Varsayılan
`linear-gradient(120deg, #f2801f 0%, #a3338c 100%)`'dir.

- Bir kez çalışır; önizleme, renk çubuğu ve kadran CSS değişkenleriyle boyanır.
- Dışarıdan gelen yeni değer ayrıştırılır ve seçili durağın renk düzenleyicisi dahil editörün durumunun yerine geçer.
  Gradyan olmayan metin yok sayılır ve editör elindekini korur.
- Çubuğa tıklamak, rengi o noktadaki gradyan rengi olan (`colorAt`) bir durak ekler; yani ekleme görünümü değiştirmez.
  Durağı yana sürüklemek taşır. Çok aşağı sürüklemek ya da üzerindeyken Delete / Backspace basmak siler. En az iki durak
  her zaman kalır.
- Açı linear (yön) ve conic (başlangıç açısı) için geçerlidir; radial gradyanın açısı yoktur, bu yüzden açı denetimleri
  onda gizlenir. Şekil / konum metni (`ellipse at 30% 40%`) bağladığın değerden korunur.
- Renk ya da tema token'ı listesi olan hazır gradyan çubuk boyunca eşit dağıtılır ve mevcut tür ile açıyı kullanır; CSS
  gradyanı olan hazır ayar her şeyin yerine geçer.
- Tema token'ları (`"brand-orange"`) gerçek renklere çözülür; yani değer asla token içermez.

## Prop'lar

- `value` / `bind:value` — CSS metni olarak gradyan. `onChange(v)` her değişiklikte çalışır.
- `types` — sunulacak türler: `["linear", "radial", "conic"]`'in bir alt kümesi. Tek tür varsa seçici gizlenir.
- `presets` — `{ label, value }` listesi; `value` bir CSS gradyanı ya da renk / token listesi. Varsayılan: HADİ ve tema
  gradyanları; `false` satırı gizler.
- `output` — kopyala düğmeli CSS satırı (`background: …;`), varsayılan `true`.
- `preview` — üstteki büyük önizleme, varsayılan `true`. `dial` — açı kadranı, varsayılan `true`.
- `angles` — hızlı açı düğmeleri: varsayılan 45'lik adımlarla 0'dan 315'e; kendi derece listen; `false` gizler.
- `hint` — renk çubuğunun altındaki tek satırlık ipucu, varsayılan `true`. `position` — seçili durağın konumu (yüzde) için
  sayı alanı, varsayılan `true`.
- `labels` — kendi metinlerin (`editor`, `preview(css)`, `type`, `linear`, `radial`, `conic`, `angle`, `degrees(n)`,
  `quickAngles`, `stops`, `stop(number, color)`, `hint`, `position`, `presets`, `preset(name)`, `copy`, `copied`).
- `disabled`, `readonly` (hiçbir şey değişmez), `aria-label`, `class` (editörün kartına).

## Örnek

```tsx
import { GradientEditor } from "march/ui";

function HeroDesigner() {
  let $bg = "linear-gradient(135deg, #f2801f 0%, #a3338c 100%)";

  return <div class="designer">
    <GradientEditor
      bind:value={$bg}
      types={["linear", "radial"]}
      angles={[0, 90, 180, 270]}
      presets={[{ label: "Sunset", value: ["#f2801f", "#a3338c"] }, { label: "Ocean", value: ["brand-blue", "brand-green"] }]}
    />
    {/* the value is valid CSS: use it directly */}
    <header class="hero" style={{ background: $bg }}>Welcome</header>
  </div>;
}
```

## Erişilebilirlik ve klavye

Her durak, kaydırıcı rolüne ve "Stop 2: #a3338c" gibi bir ada sahip bir düğmedir; yalnız seçili durak Tab sırasındadır.
Ok tuşları onu 1 (Shift ile 10) oynatır, Home ve End 0 ve 100'e atlar, Delete ya da Backspace siler. Açı kadranı da bir
kaydırıcıdır: oklar açıyı 1 derece değiştirir, sürüklerken Shift tutmak 15'e yapıştırır. Hızlı açılar aç/kapa
düğmeleridir. Önizlemenin CSS'i anlatan bir metin açıklaması vardır, kopyala düğmesi "Copied" duyurur.

## Sık yapılan hatalar

- Linear, radial ya da conic gradyan olmayan bir değer bağlamak (düz renk, `url(...)`): yok sayılır; editör varsayılanını ya da
  son geçerli gradyanı gösterir.
- Yazılan CSS'in verdiğin metin olacağını beklemek: yeniden yazılır (konumlar tek ondalığa yuvarlanır, renkler renk
  düzenleyicinin yazdığı biçimde olur); `repeating-` ve radial şekil / konum korunur.
- Radial gradyan için açı verip görünür etki beklemek: radial gradyan açıyı yok sayar, hiçbir şey değişmez (`ellipse at top`
  gibi bir şekil kullan).
- Tek durak istemek: editör en az iki durak ister.
