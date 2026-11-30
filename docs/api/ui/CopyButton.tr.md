`CopyButton`, basılınca bir metni panoya kopyalar ve bunun işe yaradığını gösterir: kısa bir süre etiketi "Copied"
olur, ikonu tike döner ve başarı rengini alır, sonra eski haline döner. İnsanların yeniden yazmak yerine kopyaladığı her
şeyin yanında kullan: API anahtarı, kurulum komutu, davet bağlantısı, sipariş numarası. Tarayıcı panoyu reddederse
(izin yok, HTTPS üzerinden sunulmayan sayfa) bunu bir bildirim söyler ya da senin `onError`'ın ele alır.

## Ne zaman kullanılır

- Tek basışla kopyalanacak tek bir değer: **CopyButton**.
- Kopyala düğmesi zaten içinde olan bir kod bloğu: **CodeView** (ayrıca CopyButton gerekmez).
- Kopyalama, bir öğedeki birkaç eylemden biri: bir `Menu` girdisi ya da işleyicisi `navigator.clipboard.writeText`
  çağırıp `toast` gösteren düz bir `Button` koy; CopyButton özel kopyala denetimi içindir.

## Nasıl çalışır

`CopyButton` tek bir iç sinyal tutar: "kopyalandı". Ya metin etiketli bir `Button` (`variant="ghost"`, `size="sm"`)
çizer ya da `iconOnly` ile erişilebilir adı etiket olan bir `IconButton`. Basılınca:

1. `text`'i **o anda** okur (metin, sayı ya da erişimci) ve `navigator.clipboard.writeText(String(text ?? ""))`
   çağırır.
2. Başarılıysa: "kopyalandı" doğru olur, `onCopy()` çağrılır, `duration` ms sonra (varsayılan 1500) yeniden yanlışa
   döner. Kopyalandı durumundayken etiket `copiedLabel`, ikon `copiedIcon` olur; element `is-copied` sınıfını ve başarı
   yazı rengini (ya da `copiedColor`'ı) alır; düğmedeki kendi `m:color`'ın diğer zamanlardaki renktir ve kopyalandı
   durumu bitince geri gelir.
3. Başarısızsa: `errorText` `false` değilse, tehlike türünde bir bildirim `errorText`'i gösterir (varsayılan "Could
   not copy to the clipboard.", çevrilir); ardından `onError(hata)` çağrılır.

Düğme `aria-live="polite"` taşır; metninin ya da adının "Copied"a dönmesi duyurulur. "Copied" görünürken yeniden basmak
yeniden kopyalar ve yeni bir zamanlayıcı başlatır.

## Prop'lar

- `text` — zorunlu. Kopyalanan şey: metin, sayı ya da tıklama anında okunan bir erişimci (`text={() => $token}`).
  `null` / `undefined` boş metin kopyalar.
- `label` — düğme metni ya da `iconOnly` iken erişilebilir ad. Varsayılan "Copy" (çevrilir).
- `copiedLabel` — kopyalamadan sonraki metin (ya da ad). Varsayılan "Copied" (çevrilir).
- `iconOnly` — `true` görünür metni olmayan bir ikon düğmesi çizer. Varsayılan `false`.
- `icon` — kopyala ikonu. Yalnız ikonlu düğmede her zaman vardır (varsayılan: kopyala şekli). Metinli düğme ikonu
  yalnızca verirsen gösterir; `true` varsayılan şekli ister.
- `copiedIcon` — kopyalamadan sonraki ikon. Varsayılan: tik. `false` kopyala ikonunu korur.
- `copiedColor` — kopyalandı durumunda kullanılan renk belirteci (`"brand-blue"`). Verilmezse başarı yazı rengi
  kullanılır.
- `duration` — kopyalandı durumunun kalma süresi, milisaniye. Varsayılan `1500`. Zamanlayıcı bileşene aittir: düğme
  kaldırılınca temizlenir.
- `errorText` — hata bildiriminin metni (metin ya da erişimci); `false` bildirim göstermez.
- `onCopy()` — başarılı bir kopyalamadan sonra çağrılır.
- `onError(hata)` — pano reddettiğinde çağrılır.
- `class` — düğmeye eklenen sınıflar.

## Olaylar

Sonucu `onCopy` ve `onError` bildirir. `onClick` prop'u yoktur: tıklamanın kendisi kopyalamadır.

## Örnek

```tsx
import { CopyButton } from "march/ui";
import { link } from "march/icons";

function ApiKeyRow(props: { keyValue: string; inviteUrl: () => string }) {
  return <div class="row">
    <code>{props.keyValue}</code>
    {/* icon-only: the label is the accessible name; it changes to "Copied" */}
    <CopyButton text={props.keyValue} iconOnly label="Copy API key" />
    {/* a text button with an icon, a longer confirmation and no toast on failure */}
    <CopyButton text={props.inviteUrl} icon={link} label="Copy invite link" copiedLabel="Link copied"
      duration={3000} errorText={false} onError={() => alert("Select the link and copy it by hand.")} />
  </div>;
}
```

## Erişilebilirlik ve klavye

Button ya da IconButton üzerinden yerel bir düğmedir: Tab, Enter ve Space çalışır. `aria-live="polite"`, "Copied"a
geçişi duyurur. Yalnız ikonlu CopyButton'ın her zaman erişilebilir adı vardır ve bu ad da kopyalandı etiketine döner.
Pano API'si güvenli bağlam ister (HTTPS ya da localhost); düz HTTP'de kopyalama başarısız olur ve bildirim çıkar.

## Sık yapılan hatalar

- Henüz hazır olmayan bir değer vermek: `text` tıklama anında okunur; değer sonra yükleniyorsa düz kodda önceden
  alınmış bir kopya değil, bir erişimci ver (`text={() => $token}`).
- `onError` olmadan bildirimi kapatmak (`errorText={false}`): başarısız kopyalama hiçbir şey olmamış gibi görünür.
- Aynı ekranda birden çok yalnız ikonlu düğmede genel "Copy" etiketi: neyin kopyalandığını söyle ("API anahtarını
  kopyala").
