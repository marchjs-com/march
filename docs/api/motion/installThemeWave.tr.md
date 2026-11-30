`installThemeWave(options)`, her **sayfa genelindeki yeniden biçimlendirmeyi** sert bir kesme yerine dalga olarak
getirir. Biri açık / koyu arasında geçtiğinde, bir renk teması seçtiğinde ya da vurguyu değiştirdiğinde yeni görünüm
bastığı noktadan büyür ya da eskinin üzerine boyanır. Başlangıçta bir kez çağırın; `ThemeToggle`, `ThemeMenu`,
`ThemePicker`, `AccentPicker` ve kendi `setTheme()` / `setColorTheme()` / `setAccent()` çağrılarınız bu bileşenlerde
hiçbir değişiklik yapmadan efekti alır.

## Ne zaman kullanılır

- Tema değişiminde uygulama genelinde imza niteliğinde bir an istiyorsanız: `installThemeWave()` ya da bir şekille
  `installThemeWave({ shape: "drip" })`.
- Seçtiğiniz bir başlangıç noktasıyla yalnızca tek bir yeniden biçimlendirme için:
  `themeWave(() => setColorTheme("aurora"), { origin: button })`; kuruluma gerek yoktur.
- Efekt istemiyorsanız: çağırmayın.

## Nasıl çalışır

`march/ui`'ın yeniden biçimlendirme yoluna (`setRestyleTransition`) bağlanır: tema ayarlayıcılarından biri her
çalıştığında değişiklik `themeWave(apply, options)` içine sarılır. Dalga oradan başlasın diye **son basışı** da
hatırlar: işaretçi basışları konumlarını kaydeder, odaktaki bir denetimde Enter ya da Boşluk o denetimin merkezini
kaydeder. Bir basış 5 saniye geçerlidir (seçim yapıldığında temanın stil sayfası hâlâ yükleniyor olabilir); yakın
zamanda basış olmayan değişiklik üst ortadan başlar.

Şekiller (`options.shape`):

- `"circle"` (varsayılan): yeni görünümden bir daire basış noktasından büyür (View Transitions ve clip-path
  animasyonu). Varsayılan 700 ms.
- `"drip"`: zaman yavaşlayıp durur, ekranın resmi alınır, sayfa arkasında yeni görünümü alır ve akan boya resmi yiyip
  bitirir. View Transitions yoksa sonraki üçü gibi üzerine boyanır. 1500 ms.
- `"spray"`, `"sweep"`, `"splat"`: sayfa yeni görünümü hemen alır ve eski görünümdeki pasif bir kopya boyanarak
  silinirken kullanılabilir kalır (darbelerle bir meme; satır satır; basıştan patlayan lekeler). 1600 ms. Kodları ilk
  seferde tembel yüklenir.

Azaltılmış harekette, hareket duraklatılmışken ya da tarayıcıda gereken özellik yoksa (daire için View Transitions,
boyalı şekiller için mask compositing) değişiklik hemen uygulanır.

## Parametreler

`options` (hepsi isteğe bağlı; `origin` yoktur, son basıştan alınır):

- `shape` (`"circle" | "drip" | "spray" | "sweep" | "splat"`, varsayılan `"circle"`).
- `duration` (ms): şeklin varsayılanını geçersiz kılar.
- `easing` (CSS easing, yalnız circle): varsayılan hızlı başlangıç ve yumuşak iniştir.
- `worklet` (string): kendi origin'inizdeki `spray-worklet.js` adresi (`march/src/motion/` içinden); varsa "spray"
  binlerce ince benek çizer, yoksa ya da CSS Paint olmayan yerde yumuşak lekeler.

## Dönüş değeri

`() => void`: dalgayı kapatır ve dinleyicilerini kaldırır; tema değişiklikleri yeniden anlık olur.

## Örnek

```ts
import { installThemeWave } from "march/motion";

// main.ts, once at startup: every theme or accent change now ripples out from the click
const off = installThemeWave({ shape: "circle", duration: 600 });

// Later, if a user setting says "no effects":
// off();
```

## Sık yapılan hatalar

- İki çağrıdan iki dalga beklemek: yeniden kurmak önceki dalganın yerini alır ve belge dinleyicilerini kaldırır; yalnızca
  son seçenekler geçerli olur. Önceki çağrının döndürdüğü fonksiyon etkisiz kalır, yeni dalgayı kaldıramaz.
- Burada özel `origin` beklemek: `origin`'i yalnızca `themeWave()` alır; kurulum son basışı kullanır.
- `"spray"` için başka bir origin'den `worklet` adresi vermek: kendi origin'inizden sunulmalıdır.
