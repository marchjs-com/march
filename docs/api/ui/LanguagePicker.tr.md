`LanguagePicker`, bir sitenin ya da uygulamanın dil seçicisidir ve March'ın kendi i18n'i üzerine kuruludur. Uygulamanın
gerçekten sahip olduğu dilleri (ya da verdiğin listeyi) her biri kendi dilinde yazarak ("Türkçe", "Deutsch", "日本語")
listeler, seçimi `setLocale` ile uygular, bir sonraki ziyaret için hatırlar ve ilk ziyarette uygulamayı tarayıcının
diliyle başlatır. Üst çubuğa `<LanguagePicker />` koyarsın; `<html lang dir>` dahil uygulamanın dili kendiliğinden
yönetilir.

## Ne zaman kullanılır

- Birden çok dili olan ve görünür bir dil anahtarı isteyen site ya da uygulama: **LanguagePicker**.
- Ayarlar formunda, birçok alandan biri olarak dil seçimi: `variant="select"` (yerel seçim kutusu); `march/ui`'daki
  `LocaleSelect` ise dilleri kendin listelediğin yalın bir seçim kutusudur, adlar, kalıcılık ve ilk ziyaret seçimi yoktur.
- Hiç arayüz olmadan, ilk çizimden önce dili seçmek (sunucuda çizilen bir kabukta): `march/i18n`'deki `startLocale()`;
  `LanguagePicker` onu senin yerine çağırır.
- Para birimi ya da bölge seçimi dil değildir; onun için `Select` ya da `Menu` kullan.

## Nasıl çalışır

Seçici kendi dil durumunu tutmaz. Etkin dil `march/i18n`'in `locale` sinyalidir; seçici onu geçerli girdiyi
işaretlemek ve dilleri geçerli dilde adlandırmak için okur, değiştirirken yalnızca `setLocale` kullanır.

- **Liste.** `languages` kodlarla (`"tr"`) ya da `{ code, label, sub, flag }` nesneleriyle verilir. Verilmezse (ya da
  boşsa) `knownLocales()` kullanılır: yedek dil ile `messages()` ya da `loadLocale()` ile kaydedilmiş her dil. Liste
  reaktiftir; sonradan kaydedilen bir paket ekrandaki seçicide de görünür.
- **Adlar.** Her dil `languageName(code)` ile adlandırılır (tarayıcının `Intl.DisplayNames`'i; ad tablosu gelmez).
  Verdiğin `label` önceliklidir. `names="both"` iken menüde kendi adı, altında geçerli dildeki adı görünür ("Deutsch"
  üstte, "German" altta); ikinci satır birinciyi tekrar edecekse atlanır.
- **Seçimi uygulamak.** Seçim `setLocale(code)` çağırır: önce tembel paket yüklenir, sonra `locale` değişir,
  `<html lang>` ve `<html dir>` yazılır (Arapça, İbranice, Farsça vb. için sağdan sola) ve yalnızca `t`'ye bağlı
  metinler yeniden çizilir. Ardından seçim kaydedilir ve `onChange(code)` çalışır.
- **İlk ziyaret.** `auto={false}` demedikçe, bir sayfada oluşturulan ilk seçici, kendi dilleriyle `startLocale`
  çağırır: hatırlanan dil, yoksa (`detect` ile) tarayıcının dillerine en iyi uyan, yoksa `default`. Bu sayfa başına bir
  kez olur; ikinci seçici (üst çubuğun yanında altbilgi) bunu tekrarlamaz. Algılanan dil uygulanır, ama yalnızca
  kişinin kendi seçimi kaydedilir.
- **Kalıcılık.** `persist` true: `localStorage`'da `"march-locale"` anahtarı; metin: kendi anahtarın; `false`: hiçbir
  şey kaydedilmez. Depolama kapalıysa (gizli mod) seçim yalnızca o ziyaret boyunca sürer.

## Türler

- `"menu"` (varsayılan): küre ve kısa kodu ("TR") gösteren, `Menu` açan hayalet bir `Button`; girdiler radyo
  türündedir, geçerli olan işaretlidir. `trigger` düğmeyi değiştirir: `"code"`, `"name"` (küre ve "Türkçe") ya da
  `"icon"` (yalnız küre).
- `"select"`: dillerin yerel `<select>`'i (March'ın `Select`'i); formlarda ve mobilde iyi çalışır.
- `"list"`: altbilgi için, her dil kendi dilinde, bağlantı görünümlü düğmelerden oluşan bir `<nav>`. Geçerli olan
  `aria-current="true"` ve `is-current` sınıfını alır.

## Prop'lar

- `languages` — kodlar ya da `{ code, label?, sub?, flag? }` nesneleri; erişimci olabilir. Varsayılan:
  `knownLocales()`. `label` gösterilen adı, `sub` ikinci satırı (`false`: yok) değiştirir; `flag` yalnızca `flags`
  açıkken görünür.
- `variant` — `"menu"` (varsayılan), `"select"` ya da `"list"`.
- `trigger` — menü düğmesinin içeriği: `"code"` (varsayılan), `"name"`, `"icon"`.
- `icon` — düğmenin ikonu (bir ikon ya da hiçbiri için `false`); varsayılan küre.
- `flags` — `true` her dilin `flag`'ini gösterir. Varsayılan `false`: bayrak bir ülkeyi temsil eder, dili değil.
- `names` — `"both"` (varsayılan), `"native"` (yalnız kendi adı) ya da `"local"` (geçerli dilde adlar).
- `order` — `"given"` (varsayılan) ya da `"name"` (gösterilen ada göre, geçerli dilin kurallarıyla alfabetik).
- `auto` — seçici oluşturulunca hatırlanan / tarayıcı / varsayılan dili uygular. Varsayılan `true`.
- `detect` — `auto` ile, ilk ziyarette tarayıcının dillerini kullanır. Varsayılan `true`.
- `default` — başka hiçbir şey uymazsa kullanılan dil. Varsayılan `"en"`; mevcut dillerden biri olsun.
- `persist` — `true` (varsayılan), bir depolama anahtarı ya da `false`.
- `label` — erişilebilir ad; varsayılan çevrilebilir "Language" metni. Erişimci olabilir.
- `size` — `"sm"`, `"md"` (varsayılan) ya da `"lg"`; menü düğmesi ve liste bağlantıları için.
- `placement` — menünün açıldığı yer; varsayılan `"bottom-end"`.
- `onChange` — dil uygulanıp kaydedildikten sonra koduyla çağrılır.
- `class` — seçiciye eklenen sınıflar.

## Örnek

```tsx
import { LanguagePicker } from "march/ui";
import { messages, loadLocale, t } from "march/i18n";

// texts are written in English; other languages are registered before the picker is created
messages("tr", { "Welcome": "Hoş geldin" });
loadLocale("de", () => import("./locales/de.js"));   // lazy: loaded when someone picks it
loadLocale("ar", () => import("./locales/ar.js"));   // right-to-left: <html dir="rtl"> follows

function Shell() {
  let $saved = "";
  return <header class="top-bar">
    <h1>{t`Welcome`}</h1>
    {/* globe + "TR"; lists en, tr, de, ar because those are the registered languages */}
    <LanguagePicker onChange={(code) => { $saved = code; }} />
    <p>Last choice: {$saved}</p>
  </header>;
}

function Footer() {
  // a row of links; this one does not repeat the start-up detection of the picker above
  return <footer><LanguagePicker variant="list" names="native" /></footer>;
}
```

## Erişilebilirlik ve klavye

Menü, "Language" adlı bir düğmedir ve `menuitemradio` girdili bir `menu` açar; geçerli olan işaretlidir. Yukarı ve
aşağı ok, Home ve End gezinir, Enter seçer, Escape kapatır. Her girdi kendi `lang`'ini (ve `dir="auto"`) taşır; ekran
okuyucu "Deutsch"u Almanca okur. Düğmedeki kısa kod `aria-hidden`'dır, erişilebilir ad "Language" kalır. Seçim kutusu
aynı adlı yerel bir `select`'tir. Liste, bağlantıları kendi dilinde olan, geçerlisi `aria-current="true"` taşıyan,
"Language" adlı bir `nav`'dır.

## Sık yapılan hatalar

- Tembel paketleri seçiciden sonra kaydetmek: liste güncellenir (reaktiftir), ama ilk ziyaret seçimi o an bilinen
  dillerle çoktan çalışmıştır; tarayıcısı `de` isteyen ziyaretçi İngilizce'de kalır. `messages()` ve `loadLocale()`'i
  seçiciyi oluşturmadan önce çağır.
- Bayrak beklemek: varsayılan olarak kapalıdır; hem `flags` hem de dilde bir `flag` gerekir.
- `"de"` kayıtlı değilken `default="de"` vermek: seçici yine `"de"`'yi uygular ama metin olmadığından her şey yedek
  metinlerle görünür.
- Sayfaya iki seçici koyup ikisinin de algılama yapmasını beklemek: başlangıç seçimini yalnızca ilki yapar; ikincisi
  dili yalnızca gösterir ve değiştirir.
- Metni olmayan kodlardan oluşan bir `languages` listesinin uygulamayı çevireceğini sanmak: seçici `locale`'i
  değiştirir, çeviri sağlamaz.
