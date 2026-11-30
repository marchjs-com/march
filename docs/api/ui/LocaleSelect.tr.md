`LocaleSelect`, uygulamanın dilini seçmek için küçük bir açılır listedir. Verdiğin dilleri listeler, geçerli olanı
gösterir ve kullanıcı başkasını seçince March'ın dilini değiştirir (`setLocale`): `` t`…` `` ile yazılmış her metin yeni
dilde yeniden çizilir ve `<html lang dir>` güncellenir. Listeyi sen verirsin; geçişi o yapar.

## Ne zaman kullanılır

- Üst bilgide, alt bilgide ya da ayarlar sayfasında dil değiştirici.
- Renk temaları için: **ThemePicker**; o dilleri değil temaları seçtirir.
- Formun parçası olan (kullanıcı profilinde saklanan) bir dil seçimi: `bind:value` ile `Select` kullan, çünkü
  LocaleSelect her zaman çalışan uygulamanın dilini değiştirir.
- Çevirisini yapmadığın dilleri sunmak: yalnızca paketini kaydettiğin dilleri (`messages()` ya da `loadLocale()`)
  listele.

## Nasıl çalışır

Değeri geçerli `locale()` olan, kompakt (`m-select-sm`) bir `Select` çizer. Kullanıcı bir kayıt seçince `setLocale(value)`
çağrılır; o, `loadLocale` ile kaydedilmiş tembel bir paket varsa önce onu yükler, sonra dili ayarlar ve `<html>` üzerine
`lang` ile `dir` (sağdan sola diller için `rtl`) yazar. `onChange`, `setLocale` bittikten sonra çağrılır; yani tembel
bir paket gerekiyorsa yeni dil o sırada yüklenmiş ve etkindir.

`options` bir dizi ya da erişimci olabilir; liste çalışma zamanında değişebilir. Her kayıt `{ value: "tr", label:
"Türkçe" }` ya da hem değer hem etiket olarak kullanılan düz metindir. Her dilin **kendi adını** göster ("Deutsch",
"German" değil); böylece geçerli dili okuyamayan biri kendi dilini yine bulur.

Seçimde boş seçenek yoktur (`placeholder` kapalı) ve erişilebilir adı `label` vermedikçe "Language"'dir.

## Prop'lar

- `options` — diller: `{ value, label }` nesneleri ya da metinler; bir değer ya da listeyi döndüren fonksiyon. Zorunlu.
- `label` — seçim kutusunun erişilebilir adı (varsayılan "Language"; `t` ile çevrilir).
- `onChange` — `setLocale` bittikten sonra (tembel paket o sırada yüklenmiştir) seçilen dil koduyla çağrılır. Seçimi kaydetmek için kullan
  (`localStorage`, profil).
- `class` — seçim kutusuna ek sınıflar.

## Örnek

```tsx
import { LocaleSelect } from "march/ui";
import { loadLocale, messages } from "march/i18n";

// the Turkish pack is loaded the first time Turkish is chosen
loadLocale("tr", () => import("./locales/tr.ts"));
messages("de", { "Save": "Speichern" });

function LanguageMenu() {
  return <LocaleSelect
    options={[
      { value: "en", label: "English" },
      { value: "tr", label: "Türkçe" },
      { value: "de", label: "Deutsch" },
    ]}
    onChange={(loc) => localStorage.setItem("lang", loc)}
  />;
}
```

## Erişilebilirlik ve klavye

Gerçek bir seçim kutusudur: Tab ile odaklanılır, ok tuşları ya da yazarak seçilir, Enter ile onaylanır. "Language" etiketi
ekran okuyucularca okunur. Sayfanın `lang` özniteliği seçimle değiştiği için ekran okuyucular telaffuzu da değiştirir.

## Sık yapılan hatalar

- Mesajlarını kaydetmeden bir dil listelemek: geçiş olur ama metin kaynak dilde kalır.
- Etiketleri geçerli dilde yazmak (Türk kullanıcıya "Turkish"): her dilin kendi adını kullan.
- Önceki seçimin sonraki ziyarette geri gelmesini beklemek: `LocaleSelect` saklamaz. `onChange`'de kaydet, açılışta
  `setLocale` çağır.
