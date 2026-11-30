`themeWave(change, options)`, sayfanın tamamını etkileyen bir stil değişikliğini (koyu / açık geçişi, renk teması ya da
vurgu rengi) ani bir sıçrama yerine görünür bir dalga olarak çalıştırır. Yeni görünüm, kullanıcının bastığı noktadan
mürekkep yayılır gibi büyür ya da birkaç fırça biçiminden biriyle boyanır. Değişikliği yapan bir işlev verirsin; işlev
geçişin içine sarılır ve dalga bitince çözülen bir söz (promise) döner.

## Ne zaman kullanılır

- Kendi tetiklediğin tek seferlik stil değişikliği: `themeWave(() => setTheme("dark"), { origin: button })`.
- Uygulamadaki her tema değişikliği, yerleşik ThemeToggle, ThemeMenu, ThemePicker ve AccentPicker dahil: bunun yerine
  başlangıçta bir kez `installThemeWave()` çağır; `setTheme`, `setColorTheme` ve `setAccent` bir dalgadan geçirilir ve en
  son tıklama, dokunma ya da tuşa basma noktası hatırlanır.
- Yalnızca tek bir öğenin renklerini canlandırmak: sıradan bir animasyon ya da CSS geçişi kullan; bu işlev tüm sayfayı
  etkiler.

## Nasıl çalışır

`change`, görünümü gerçekten değiştiren işlevdir. Sayfayı eşzamanlı olarak değiştirmelidir (tema ayarlamak, sınıf ya da
değişken değiştirmek). Çevresinde olanlar `shape` değerine bağlıdır:

- `"circle"` (varsayılan): tarayıcının View Transitions özelliğini kullanır. Sayfanın fotoğrafı çekilir, `change` çalışır
  ve yeni görünümden bir daire `origin` noktasından ekranın en uzak köşesine kadar büyür (700 ms, hızlı başlayan,
  yumuşak inen bir eğri). Sürerken kök öğede `data-m-wave` özniteliği bulunur; CSS'in ona göre ayarlanabilir.
- `"drip"`: zaman yavaşlayıp durur, ekranın resmi alınır, sayfa resmin arkasında yeni görünümü alır ve boya resmi
  yukarıdan aşağı yer (1500 ms). View Transitions olmayan tarayıcılarda bunun yerine canlı sayfa boyanır.
- `"spray"`, `"sweep"`, `"splat"` (ve yedek olarak `"drip"`): üzerine boyanır. Sayfa yeni görünümü hemen alır ve
  kullanılabilir kalır; üstündeki eski görünümün etkileşimsiz bir kopyası boyanarak silinir: darbelerle bir meme
  (`spray`), satır satır bir süpürme (`sweep`), basılan noktadan patlayan lekeler (`splat`). Varsayılan 1600 ms. Bu
  biçimlerin kodu ayrı bir parçadır ve ilk gerektiğinde yüklenir.

Tarayıcıda gereken özellik yoksa (daire için View Transitions, boyalı biçimler için mask compositing), kullanıcı azaltılmış
hareketi seçmişse ya da "hepsini duraklat" açıksa `change` doğrudan çalışır ve yeni görünüm bir anda gelir. İç içe geçen
dalgalar yönetilir; `data-m-wave` özniteliği sonuncudan sonra kaldırılır.

## Parametreler

- `change` - yeni görünümü uygulayan işlev.
- `options.origin` - dairenin (ve splat'in) başladığı yer: ekran noktası `{ x, y }`, bir öğe (merkezi) ya da hiçbiri
  (ekranın üst ortası).
- `options.shape` - `"circle"` (varsayılan), `"drip"`, `"spray"`, `"sweep"` ya da `"splat"`.
- `options.duration` - milisaniye. Varsayılan: daire 700, drip 1500, diğer boyalı biçimler 1600.
- `options.worklet` - `"spray"` için: kendi origin'indeki `spray-worklet.js` adresi (`march/src/motion/` içinden kopyala).
  Verirsen sprey binlerce ince benek çizer; vermezsen ya da CSS Paint yoksa yumuşak lekeler püskürtür.
- `options.easing` - daire için CSS yavaşlama eğrisi. Varsayılan hızlı başlayan, yumuşak inen bir eğri.
- Üçüncü bir bağımsız değişken `installThemeWave`'in iç işleyişi içindir; kendin verme.

## Dönüş değeri

Dalga bittiğinde çözülen bir söz (animasyon yoksa hemen çözülür).

## Örnek

```tsx
import { themeWave } from "march/motion";
import { setTheme } from "march/ui";

function DarkModeButton() {
  let button!: HTMLButtonElement;
  // The circle starts from the middle of the button that was pressed.
  const dark = () => themeWave(() => setTheme("dark"), { origin: button });
  return <button bind:this={button} on:click={dark}>Dark mode</button>;
}
```

## Sık yapılan hatalar

- Değişikliği `change` işlevi döndükten sonra asenkron yapmak: geçiş fotoğrafını çoktan çekmiştir. Değişikliği işlevin
  içinde uygula.
- Aynı `setTheme` çağrısı için hem `installThemeWave()` hem `themeWave()` kullanmak: dalganın içinde dalga olur. Birini seç.
- `worklet`'i başka bir origin'e yöneltmek: dosya kendi origin'inden sunulmalıdır (`march/src/motion/` içinden kopyalanır).
- Spray worklet'ini zorunlu sanmak; olmadan da biçim çalışır, yalnızca lekeler daha yumuşak olur.
