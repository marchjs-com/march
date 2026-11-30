`ColorPicker` tek bileşende eksiksiz bir renk seçicidir: doygunluğu ve parlaklığı sürükleyerek ayarladığın bir kare, ton
kaydırıcısı, saydamlık kaydırıcısı, değeri hex, `rgb()` ya da `hsl()` olarak gösteren metin alanı, damlalık, yeni rengi
eskisiyle karşılaştıran önizleme, hazır paletler ve beyaza ve siyaha karşı kontrast denetimi. Bir metin sinyaline
bağlarsın, geri sıradan bir CSS rengi okursun; kodunda renk matematiği olmaz.

## Ne zaman kullanılır

- Kişi herhangi bir rengi seçmeli: marka rengi, vurgu, bir ayar sayfasında ya da düzenleyicide arka plan.
- Birkaç sabit seçenek arasından seçtirmek için **Swatch** listesi ya da **ChoicePicker**; tam seçici fazla gelir.
- Yerel `<input type="color">` için (alfa yok, palet yok, görünümü tarayıcı belirler): **ColorInput**.
- Gradyan için (birkaç renk ve bir açı): her durak için bir ColorPicker kullanan **GradientEditor**.

## Nasıl çalışır

Değer, seçilen `format`'ta bir metindir: `"#f2801f"` (alfa varsa `"#f2801f80"`), `"rgb(242 128 31)"`,
`"hsl(28 89% 54%)"`. İçeride seçici rengi ton, doygunluk, değer ve alfa olarak tutar; böylece sürükleme akıcı kalır ve gri
tonunu kaybetmez; metne yalnız değer yazılırken çevirir.

- Bir kez çalışır. Tutamaklar ve izler rengi CSS değişkenleriyle izler; sürükleme yalnız stilleri günceller.
- Değer iki yönlüdür. Dışarıdan yeni bir renk ata (`parse`'ın anladığı her biçim) tutamaklar yer değiştirir;
  çözülemeyen değer yok sayılır. Değer vermezsen `#f2801f` ile başlar.
- Metin alanına yazmak bağışlayıcıdır: metin geçerli bir renk olmadığı sürece alan geçersiz işaretlenir ve değere
  dokunulmaz; odak ayrılınca alan gerçek değere döner.
- Biçim seçici (HEX / RGB / HSL) değeri hemen yeni gösterimle yeniden yazar.
- **Recent** kişinin seçtiği son renkleri gösterir (sürükleme bitince, Enter ya da metin alanından çıkınca, palet tıklayınca).
  Yalnız bu seçici örneğinde yaşar.
- Palet girdileri CSS rengi ya da tema token'ı (`"brand-orange"`, `"cat-3"`) olabilir; token tıklandığı anda temadan okunur,
  yani paletler etkin temayı izler.
- Kontrast rozetleri oranı ve notu gösterir: AAA (7+), AA (4,5+), AA+ (3+, yalnız büyük metin) ya da tire.

## Prop'lar

- `value` / `bind:value` — CSS rengi metni olarak renk. Varsayılan `"#f2801f"`. `onChange(v)` her değişiklikte çağrılır.
- `format` — `"hex"` (varsayılan), `"rgb"` ya da `"hsl"`: değerin yazılış biçimi. Seçici bunu çalışırken değiştirir.
- `alpha` — `true` (varsayılan) saydamlık kaydırıcısını gösterir ve değerde saydamlığa izin verir; `false` hep opak renk yazar.
- `palettes` — seçicinin altında gösterilen `{ label, colors }` listesi, ya da hiç istemiyorsan `false`. Varsayılan: dört
  HADİ rengi ve tema paleti. Recent grubu senin listenin ardına eklenir.
- `recent` — tutulacak son renk sayısı, varsayılan `8`; `0` grubu gizler.
- `eyedropper` — varsayılan `true`; düğme yalnız tarayıcıda `EyeDropper` API'si varsa görünür. `eyedropperIcon` ikonunu değiştirir.
- `contrast` — varsayılan `true`: beyaza ve siyaha karşı kontrast. `preview` — eski / yeni önizleme, varsayılan `true`.
  `formats` — HEX / RGB / HSL seçici, varsayılan `true`. `input` — metin alanı, varsayılan `true`.
- `labels` — erişilebilir adlar ve palet başlıkları için kendi metinlerin (`picker`, `area`, `hue`, `opacity`,
  `eyedropper`, `value`, `format`, `contrast`, `onWhite`, `onBlack`, `hadiColors`, `theme`, `recent`).
- `disabled`, `readonly` (değişiklik olmaz; renk okunabilir kalır), `required`, `invalid`, `name`, `id`, `aria-label`,
  `class` diğer form denetimlerindeki gibidir.

## Örnek

```tsx
import { ColorPicker } from "march/ui";

function BrandSettings() {
  let $brand = "#f2801f";
  let $withAlpha = true;

  return <section>
    <ColorPicker
      bind:value={$brand}
      alpha={$withAlpha}
      palettes={[{ label: "Our colours", colors: ["#0b5fff", "brand-green", "#111111"] }]}
    />
    {/* the value is a plain string you can use anywhere */}
    <div style={{ background: $brand, height: "3rem" }}>Preview of {$brand}</div>
  </section>;
}
```

## Erişilebilirlik ve klavye

Renk karesi, değeri sözcüklerle okunan bir kaydırıcıdır ("Saturation 87%, brightness 95%"). Ok tuşları 1, Shift 10 adım
oynatır; Home ve End uçlara atlar (sağdan sola düzenlerde ayna). Ton ve saydamlık, olağan kaydırıcı tuşları ve "199
degrees" gibi değerleri olan aralık kaydırıcılarıdır. Seçici etiketli bir gruptur, her düğme ve renk kutusunun erişilebilir
adı vardır, önizleme "New color …, was …" diye duyurulur. `disabled` ya da `readonly` iken hiçbir şey değişmez.

## Sık yapılan hatalar

- Yazılan ya da bağlanan `var(--x)`, `color-mix()` ya da `currentColor` değerinin kabul edileceğini sanmak: yok sayılırlar.
  CSS renk adları (`red`, `rebeccapurple`) tarayıcıda kabul edilir; hex, `rgb()`, `hsl()`, `oklab()` ve `oklch()` her yerde çalışır.
- `alpha={false}` verip saydam bir değer bağlamak: seçici bir sonraki değişiklikte opak renk yazar.
- Sürüklemeden sonra sinyalden eski rengi okuyup değişmemiş olmasını beklemek: sinyal her zaman güncel rengi tutar; eski
  değer yalnız önizlemede saklanır.
- `value`'ya tema token'ı koymak: token'ı yalnız paletler kabul eder, `value` renk alır.
