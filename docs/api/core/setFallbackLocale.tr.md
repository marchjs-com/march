`setFallbackLocale(loc)`, etkin dilde bir anahtar eksik olduğunda mesajları kullanılacak dili seçer. Varsayılan `"en"`dir.
Bir Türkçe mesaj henüz çevrilmediyse March çıplak anahtar yerine İngilizcesini gösterir.

## Ne zaman kullanılır

- Kaynak dilin İngilizce değilse (anahtarların Türkçe cümleler ve eksiksiz katalog Türkçe ise): açılışta bir kez
  `setFallbackLocale("tr")` çağır.
- Büyük ölçüde çevrilmiş ve komşu bir dile yaslanması gereken bölgesel dil (Avusturya Almancası için Almanca).
- *Etkin* dili değiştirmek için `setLocale`; bu fonksiyon yalnızca ıskalayan aramaları etkiler.

## Nasıl çalışır

Ayar tek bir değerdir ve `t` tarafından okunur (derleyicinin i18n yapısındaki JSX metin araması onu kullanmaz). Arama başarısız olunca sıra şudur: etkin dil, temel dili (`"pt-BR"` için
`"pt"`), yedek dil ve en sonunda anahtar metnin kendisi. Ayarlamak hiçbir şey yüklemez: yedek dilin mesajları daha önce
`messages(loc, dict)` ile kaydedilmiş (ya da `setLocale` / `loadLocale` ile yüklenmiş) olmalıdır; mesajı olmayan yedek dil
yokmuş gibi davranır. Kendi başına tepkisel değildir; bu yüzden açılışta, ilk metin çizilmeden önce çağır. Ekrandaki
metinler, dil ya da mesajlar değişene kadar yeniden aranmaz.

Fonksiyon ayrı küçük bir modülde durur; hiç çağırmayan bir uygulama bunun bedelini ilk parçasında ödemez.

## Parametreler

- `loc` (`string`): düşülecek dil etiketi, örneğin `"en"` ya da `"tr"`.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { messages, setFallbackLocale, setLocale, t } from "march";

// the project is written in Turkish; English is a partial translation
setFallbackLocale("tr");
messages("tr", { "Kaydet": "Kaydet", "İptal": "İptal" });
messages("en", { "Kaydet": "Save" });   // "İptal" is not translated yet

await setLocale("en");
// t`Kaydet` -> "Save"
// t`İptal`  -> "İptal" (taken from the fallback, not shown as a key)
```

## Sık yapılan hatalar

- Geç çağırıp zaten çizilmiş metinlerin değişmesini beklemek: çizimden önce ayarla.
- Mesajı kaydedilmemiş bir dili göstermek: arama anahtarda biter.
- Dil değiştirmek için kullanmak: o `setLocale`'in işidir.
