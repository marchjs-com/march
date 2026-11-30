`AppPreview`, **bir IDE kabuğunun önizleme paneli**dir: kişinin yaptığı şeyi gösteren bir sahne ve üstünde bu sonucu başka
bir tema, vurgu, açık ya da koyu kip, dil, cihaz boyutu ya da ağ hızıyla denemek için bir araç çubuğu, bir de tam ekran
düğmesi. Ayarlar **yalnızca önizlemeye** uygulanır; çevresindeki sayfa kendi görünümünü korur.

## Ne zaman kullanılır

- Bir oyun alanında ya da `AppUI` uygulamasında, bir "Preview" panelinin içeriği olarak, kişinin düzenlediği bileşeni
  sararak.
- Duyarlı davranışı (telefon, tablet, masaüstü çerçevesi), bir temayı, bir dili ya da yavaş bir ağı tüm sayfayı değiştirmeden
  denemek istiyorsan.
- Araçsız, düz çerçeveli bir örnek için normal bir kapsayıcı yeter. Yalnızca cihaz çerçevesi için **DevicePreview** kullan.

## Nasıl çalışır

`AppPreview` bir kez çalışır ve birleşik bir blok döndürür: bir **araç çubuğu** (yalnızca gösterecek bir şey varken
görünür), ortasında `children`'ının durduğu **sahne** ve altında isteğe bağlı bir `footer`.

- **Araçlar varsayılan olarak kapalıdır.** İstediklerini `toolbar` ile belirt: hepsi için `true` ya da
  `{ theme, accent, mode, language, fullscreen, device, network }` içinde istediklerine `true`. `tools` (kendi düğümlerin)
  çubuğun başında görünür ve çubuğun görünmesini de sağlar.
- **Tema, vurgu ve kip** sahneye yazılır (`data-m-theme`, `data-m-accent`, `data-theme`); yalnızca önizleme yeniden
  biçimlenir. Seçimi yönetmek ya da kaydetmek için `theme`, `accent` ya da `mode`'a sinyal ver (varsayılanlar: `""` =
  sayfanın teması, `"primary"` = temanın vurgusu, `"system"` = sayfanın açık / koyusu).
- **Dil**, `languages` (`[{ value, label }]`) içinden bir kod tutan bir sinyaldir; `""` varsayılan metinlerdir. Önizleme
  kendiliğinden çeviri yapmaz: değiştirmek için içeriğinde (ya da bir i18n kapsamında) `language()` değerini oku.
- **Cihaz**: cihaz kimliği tutan bir sinyal (`""` paneli doldurur). İçerik o zaman cihazın gerçek boyutunda, sahneye
  sığdırılmış bir `DevicePreview` içinde çizilir; `rotate` onu yana çevirir. Aracın listesi `devices`'tan gelir (varsayılan:
  tüm `PREVIEW_DEVICES` kataloğu ve senin eklediklerin).
- **Ağ** yalnızca önizlemedeki kodun çağrılarını (fetch / XHR) seçilen profile göre yavaşlatır (örneğin çevrimdışı ya da yavaş bağlantı). Araç
  açıkken sayfanın `fetch` ve `XHR`'ı sarılı kalır. Önizleme kodu sayfayı paylaşıyorsa `scope` (bir `CallScope`) ver; böylece
  yalnızca onun çağrıları ve cihaz değerleri (`navigator.onLine`...) etkilenir.
- **Tam ekran**, tarayıcının Fullscreen API'sini kullanır; tarayıcının reddettiği yerlerde (bazı gömülü görünümler) önizleme
  sayfanın üstünü kaplar. Esc ya da düğmeye yeniden basmak çıkarır. Tam ekranda araç çubuğu üstte yüzer ve kayarak gizlenir;
  imleci üst kenara götürmek onu geri getirir (dokunmatik ekranlarda yerinde kalır).

## Prop'lar

`theme`, `accent`, `mode`, `language`, `device`, `rotate` (sinyaller; verilmezse her biri içeride üretilir), `devices`,
`languages`, `scope`, `toolbar`, `tools`, `label` (araç çubuğunun erişilebilir adı, varsayılan "Preview tools"), `children`,
`footer` (sahnenin altı, örneğin gösterilen bileşenin kodu) ve `class`. `devices`, `languages` ve `toolbar` sinyal alır.

## Örnek

```tsx
import { AppPreview, Button, PREVIEW_DEVICES } from "march/ui";
import { signal } from "march";

function ComponentPreview() {
  const device = signal("");        // "" fills the stage
  const language = signal("");
  let $count = 0;
  return <AppPreview
    device={device} language={language}
    toolbar={{ theme: true, mode: true, language: true, device: true, network: true, fullscreen: true }}
    languages={[{ value: "", label: "English" }, { value: "tr", label: "Türkçe" }]}
    devices={PREVIEW_DEVICES}
    footer={<code>{"<Button>Counter</Button>"}</code>}>
    <Button on:click={() => { $count++; }}>
      {language() === "tr" ? "Sayaç" : "Counter"}: {$count}
    </Button>
  </AppPreview>;
}
```

## Erişilebilirlik ve klavye

Araç çubuğu `role="toolbar"` taşır ve erişilebilir adı `label`'dan gelir. Her araç adı olan gerçek bir düğme ya da menüdür;
cihaz ve ağ düğmeleri mevcut değerlerini etiketlerinde söyler (örneğin "Screen size: Fit"). Esc tam ekrandan çıkarır;
yalnızca bir menü, liste ya da pencere açıksa önce o kapanır.

## Sık yapılan hatalar

- Varsayılan olarak araç çubuğu beklemek: `toolbar` (ya da `tools`) olmadan çubuk çizilmez.
- Dil aracının içeriğini çevirmesini beklemek: yalnızca `language` sinyalini değiştirir.
- `toolbar={{ accent: false }}` verip diğerlerinin açık olmasını beklemek: yalnızca `true` verilen araçlar görünür.
- Önizleme kodu sayfayı paylaşırken ağ aracını `scope` olmadan kullanmak: sayfadaki her çağrı yavaşlar.
