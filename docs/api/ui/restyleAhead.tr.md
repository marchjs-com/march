`restyleAhead()`, `setRestyleTransition` ile kurduğunuz geçişe gönderilen bir işarettir: "sayfa çapında bir yeniden stilleme
olmak üzere, eski görünümün resmini şimdi al". Tema ayarlayıcıları bunu sizin yerinize çağırır; yalnızca tüm sayfanın
görünümünü değiştiren kendi ayarlayıcınızı yazıyorsanız siz çağırırsınız.

## Ne zaman kullanılır

- Kendi sayfa çapı ayarlayıcınızı yazdınız (yoğunluk anahtarı, `<html>`'e yazılan yazı boyutu ölçeği) ve tema dalgasına
  katılmasını istiyorsunuz: önce `restyleAhead()` çağırın, sonra özniteliği değiştirin.
- Yerleşik `setTheme`, `setColorTheme`, `ThemeToggle` ya da `ThemePicker` kullanıyorsanız hiçbir şey yapmayın. Değer
  gerçekten değiştiğinde zaten bunu çağırırlar.
- Geçişin kendisini kurmak: `setRestyleTransition(fn, prepare)` (ya da `march/motion`'dan `installThemeWave()`).

## Nasıl çalışır

`setRestyleTransition(fn, prepare)` iki şey saklar: yeniden stillemeyi bir geçişin içinde çalıştıran `fn` ve isteğe bağlı
`prepare`. `restyleAhead()` kurulu bir `prepare` varsa onu çağırır, yoksa hiçbir şey yapmaz. `prepare`'in fırlattığı hata
yutulur: hazırlanamayan bir geçiş sadece hiçbir şey hazırlamaz, yeniden stilleme yine de gerçekleşir.

Neden var: kontrollü bir bileşen (tema seçici) yeni seçimi hemen göstermelidir ama sayfanın kendisi daha sonra
değişebilir (renk teması stil dosyası yüklendikten sonra uygulanır). Geçişin bu yüzden, bir şey değişmeden *önce* eski
görünümü yakalayacağı (örneğin dalganın eski sayfa görüntüsü ve kullanıcının tıkladığı nokta) bir ana ihtiyacı vardır.
`restyleAhead` o andır. `setTheme` ve `setColorTheme` onu yalnız değer gerçekten farklıysa çağırır; `setAccent` hiç geçiş
kullanmaz.

Argüman almaz, bir şey döndürmez.

## Örnek

```tsx
import { restyleAhead } from "march/ui";

// a page-wide density setting: "comfortable" | "compact", stored on <html data-density>
export function setDensity(value: "comfortable" | "compact"): void {
  const root = document.documentElement;
  if (root.dataset.density === value) return;
  // 1. tell an installed transition (the theme wave) that a new look is coming
  restyleAhead();
  // 2. change the look
  root.dataset.density = value;
}
```

## Sık yapılan hatalar

- Değişiklikten sonra çağırmak: eski görünüm gitmiştir, geçişin yakalayacağı bir şey kalmaz.
- Hiçbir şey değişmiyorken çağırmak: geçiş hazırlanabilir (örneğin görüntü alır) ve hiç çalışmayabilir.
- Kendi başına bir şeyi canlandıracağını sanmak: yalnızca haber verir; animasyon ancak `setRestyleTransition` /
  `installThemeWave()` ile vardır.
- Öğe düzeyindeki değişiklikler için kullanmak: tüm sayfayı yeniden stilleyen değişiklikler içindir.
