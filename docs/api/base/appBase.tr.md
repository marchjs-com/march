`appBase()`, uygulamanın kök adresinin **yol kısmını** sonda eğik çizgi olmadan döndürür: uygulama `example.com/app/`
altından sunuluyorsa `"/app"`, alan adının köküneyse `""` (boş string). Sayfa şu an hangi rotayı gösteriyor olursa olsun
"uygulamam hangi klasörün altında yaşıyor?" sorusunu yanıtlar.

## Ne zaman kullanılır

- Uygulamanın klasörü içinde kalması gereken bir yolu elle kurarken; örneğin `location.pathname` ile karşılaştırmak ya da
  bir service worker'a gönderdiğin yola önek eklemek için.
- Bir dosyanın **tam URL'si** gerekiyorsa: `appUrl("media/photo.jpg")`. Kökü `URL` nesnesi olarak istiyorsan:
  `appBaseUrl()`.
- Uygulama içinde gezinmek: `navigate("/users/42")` ve `<Link href>` tabanı senin yerine ekler; kendin ekleme.

## Nasıl çalışır

`appBaseUrl()` çağırır (kökü bir kez bulur ve önbelleğe alır) ve `pathname` değerinden son `/` karakterini atar.
Kökün bilinemediği tarayıcı dışında `""` döner.

Kök şu sırayla aranır, ilk bulunan geçerli olur:

1. `setAppBase()` ile verdiğin değer;
2. sayfadaki bir `<base href>` öğesi;
3. `march build`'in `index.html`'e `<meta name="march-base">` olarak yazdığı taban (`march.config.js` içindeki `base`
   `"/app/"` gibi bir yolsa);
4. giriş betiği bir `assets/` klasöründeyse (`march build` oraya koyar) onun üstündeki klasör;
5. aksi halde http(s) için alan adının kökü (`/`), `file://` için sayfanın kendi klasörü.

Böylece aynı derleme ayar yapmadan alan adı kökünde, alt klasörde, dosyadan ve iframe içinde çalışır.

## Dönüş değeri

Bir `string`: kökte `""`, aksi halde `/` ile başlayan ve sonunda `/` olmayan bir yol.

## Örnek

```ts
import { appBase, appUrl } from "march/base";

// app served from https://example.com/app/
appBase();                 // "/app"
appUrl("media/photo.jpg"); // "https://example.com/app/media/photo.jpg"

// is the current page inside the app's "settings" area?
const inSettings = location.pathname.startsWith(`${appBase()}/settings`);
```

## Sık yapılan hatalar

- Göreli bir yolla birleştirmek (`appBase() + "media/a.jpg"`): arada eğik çizgi yoktur. `appUrl` kullan.
- Sonda eğik çizgi olduğunu varsaymak: yoktur; `${appBase()}/x` içinde hem `""` hem `"/app"` doğru çalışır.
- Kaynağa `"/app"` yazmak: uygulama taşınır taşınmaz bozulur; `appBase()`'e sor.
