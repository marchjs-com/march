`appUrl(path)`, uygulamanın içindeki bir yolu (`media/photo.jpg` gibi bir genel dosya ya da uygulama yolu) uygulamanın
kökü altında tam bir URL'ye çevirir. Sonuç sayfanın hangi rotayı gösterdiğine bağlı değildir: `/users/42/edit` üzerinde
düz bir `<img src="media/photo.jpg">` `/users/42/media/photo.jpg` yolunu arar; `appUrl("media/photo.jpg")` ise her zaman
`https://example.com/app/media/photo.jpg` verir (alan adı kökünde, alt klasörde ya da `file://` üzerinde karşılık gelen adres).

## Ne zaman kullanılır

- Koddan başvurduğun görsellerin, yazı tiplerinin, indirmelerin ve diğer genel dosyaların `src` / `href` değeri.
- `fetch`, worker ya da `new Audio(...)` gibi yerlere verilen ve uygulamanın içine işaret etmesi gereken yollar.
- `<Link href>` ve `navigate()` için gerekmez: yönlendirici tabanı kendisi ekler.
- Başka bir sitenin dosyası için değil: tam URL'ler olduğu gibi geçer; kullanmak zararsız ama gereksizdir.

## Nasıl çalışır

1. `path` zaten kendi başına bir adresse değiştirilmeden döner: bir şemayla (`https:`, `data:`, `blob:`, `mailto:` …),
   `//` ile (protokolsüz) ya da `#` ile (parça) başlar.
2. Aksi halde baştaki `./` ve `/` atılır: baştaki eğik çizgi alan adı kökünü değil **uygulama kökünü** anlatır; yani
   `appUrl("/media/a.jpg")` ile `appUrl("media/a.jpg")` aynıdır.
3. Kalan kısım `appBaseUrl()` köküne göre çözülür ve tam `href` döner.
4. Kök bulunamıyorsa (tarayıcı yok) temizlenmiş göreli yol döner.

Kök önbelleğe alınır; bu yüzden döngüde çağırmak ucuzdur.

## Parametreler

- `path` — başında `/` olan ya da olmayan bir dosya ya da uygulama yolu.

## Dönüş değeri

Bir `string`: tam URL; mutlak adreslerde girdi olduğu gibi.

## Örnek

```tsx
import { appUrl } from "march/base";

export function Avatar(props: { name: string }) {
  // works on every route and in any sub-folder
  return <img src={appUrl(`media/avatars/${props.name}.jpg`)} alt={props.name} />;
}

appUrl("https://cdn.example.com/a.png"); // unchanged
appUrl("#section");                      // unchanged
```

## Sık yapılan hatalar

- `"/media/a.jpg"` yolunun alan adı kökü olmasını beklemek: burada uygulama kökü demektir.
- Dosyayla birlikte sorgu ya da hash vermek: yol metninin parçası olarak kalır; çağırmadan önce kendin kur.
- Göreli `src` metinleri yazıp yalnızca ana rotada denemek.
