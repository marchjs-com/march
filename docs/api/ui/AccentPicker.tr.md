`AccentPicker`, kullanıcıya uygulamanın vurgu rengini seçtiren küçük bir menü düğmesidir: ana düğmelerin, odak
halkalarının, bağlantıların ve etkin gezinti öğesinin aldığı renk. Açıldığında yuvarlak renk örneklerinden oluşan bir
ızgara çıkar (önce temanın kendi rengi, sonra marka ve anlamsal renkler); birini seçmek tüm uygulamayı bir anda
yeniden renklendirir ve seçim bir sonraki ziyaret için hatırlanır.

## Ne zaman kullanılır

- İnsanların rengi kişiselleştirdiği bir ayarlar ekranı ya da üst çubuk: **AccentPicker**; genelde tüm görünümü seçen
  `ThemePicker` ve açık / koyu düğmesi `ThemeToggle` ile yan yana.
- Uygulamanız için sabit bir renk: seçici yapmayın, başlangıçta bir kez `setAccent("brand-blue")` çağırın.
- Herhangi bir serbest renk değeri: vurgu renk belirteçleriyle sınırlıdır; form bileşenlerindeki bir renk girdisini kullanın.
- Sayfayı değiştirmemesi gereken bir önizleme (örnek gösteren bir tema editörü): seçiciye kendi `value` ve `onChange`
  değerlerini verin (aşağıya bakın).

## Nasıl çalışır

Varsayılan olarak seçici sayfaya bağlıdır: `accent()` değerini vurgular, bir örnek seçilince `setAccent(token)` çağırır;
bu da seçimi `localStorage`'a (`m.accent`) kaydeder ve `<html>` üzerine `data-m-accent` koyar.

`onChange` verirseniz seçici **kendi değer kipine** geçer: sizin `value` değerinizi (varsayılan `"primary"`) gösterir,
`onChange(token)` çağırır ve sayfanın vurgusuna hiç dokunmaz. Bunu kendi `data-m-accent` değerini taşıyan kapsamlı bir
kapta vurguyu önizlemek için kullanın. Bu kipte `theme` ve `mode`, "temanın kendi rengi" örneğinin hangi temayla (ve
açık ya da koyu) çizileceğini belirler; varsayılan olarak sayfayı izler.

Menü, damla ikonlu bir `Dropdown`'dır ve etiketi (varsayılan "Accent", çevrilir) gösterir. Renk örnekleri iki sütunlu bir
`OptionList`'tir.

## Prop'lar

- `label`: düğme metni. Metin ya da erişimci; varsayılan "Accent".
- `choices`: sunulacak renk belirteçleri, sırayla. Varsayılan `ACCENT_CHOICES`. Kullanıcı temanın rengine dönebilsin diye
  listede `"primary"` bulunsun.
- `class`: menü düğmesine eklenen sınıflar.
- `placement`: panelin açıldığı yön: `"bottom-start"`, `"bottom-end"` (varsayılan), `"top-start"` ya da `"top-end"`.
- `value`: kendi değer kipinde gösterilen renk (metin ya da erişimci; varsayılan `"primary"`). `onChange` yoksa yok sayılır.
- `onChange`: seçilen belirteçle çağrılır; varlığı kendi değer kipini açar.
- `theme`: kendi değer kipinde "temanın kendi rengi" örneği için tema id'si (varsayılan: etkin renk teması).
- `mode`: o örnek için `"light"`, `"dark"` ya da `null` (varsayılan: sayfanınki).

## Örnek

```tsx
import { AccentPicker, ThemePicker, ThemeToggle, accent } from "march/ui";

// Top bar: the page's own accent, saved automatically
export const TopBar = () => (
  <header>
    <ThemePicker />
    <ThemeToggle />
    <AccentPicker label="Colour" placement="bottom-start" />
  </header>
);

// A preview that keeps its own colour and leaves the page alone
let $preview = "brand-purple";
export const Preview = () => (
  <section data-m-accent={() => $preview}>
    <AccentPicker value={() => $preview} onChange={(c) => ($preview = c)} />
    <p>Page accent stays: {() => accent()}</p>
  </section>
);
```

## Erişilebilirlik ve klavye

Tetikleyici, bir açılır pencere bildiren gerçek bir düğmedir (`aria-haspopup="dialog"`, `aria-expanded`); Enter ya da
Boşluk açar, Escape paneli kapatır. İçeride renk örnekleri bir seçenek listesidir: oklar gezinir, Enter seçer. Her örneğin
yalnız renk değil, metin etiketi de vardır ("Orange", "Blue"…).

## Sık yapılan hatalar

- `onChange` vermeden `value` vermek ve seçiciyi denetlemesini beklemek: `value` yalnız kendi değer kipinde okunur.
- Özel `choices` listesinden `"primary"` değerini çıkarmak.
- Kendi `onChange`'i olan bir seçicinin sayfayı yeniden renklendirmesini beklemek; yalnız sizin işleyicinizi çağırır.
