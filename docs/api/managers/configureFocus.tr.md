`configureFocus`, odak yöneticisinin tek seçeneğini ayarlar. Yönetici (`focus`) klavye odağının nerede olduğunu ve nereye
dönmesi gerektiğini bilir: Tab'ı bir diyaloğun içinde tutar, diyalog kapanınca odağı geri verir, kişinin klavye
kullanıp kullanmadığını söyler (böylece odak halkaları gösterilebilir) ve araç çubuklarına ile listelere tek Tab durağı
ve ok tuşlarıyla gezinme sağlar.

## Ne zaman kullanılır

- Odak halkası niteliğini kendi CSS'iniz ya da kodunuz yönettiği için March'ın `<html>` üzerine
  `data-m-focus-visible` yazmasını durdurmak istiyorsanız.
- Diğer her şey için (tuzak, geri verme, gezinme) hiçbir şey yapılandırmazsınız; `focus.trap()`, `focus.remember()`,
  `focus.roving()` ya da `focus:trap` ve `focus:roving` nitelikleri kullanılır.

## Nasıl çalışır

`configureFocus(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır: belge dinleyicileri kaldırılır, tuzak
yığını boşaltılır ve `<html>` üzerindeki `data-m-focus-visible` silinir. `focus`'un sonraki kullanımı yeni bir örnek
başlatır. `focus`, her zaman güncel örneğe yönlendiren ince bir nesnedir; içe aktardığınız değişken yeniden
yapılandırmadan sonra da geçerlidir. Uygulama başlarken, hiçbir tuzak açılmadan önce yapılandırın: açık tuzaklar düşer.

## Parametreler

- `config.markRoot` — `true` (varsayılan): son girdi klavyeyse `<html>` üzerinde `data-m-focus-visible` niteliği durur;
  March'ın stil dosyaları odak halkalarını yalnız klavye kullananlar için bununla çizer. `false`: nitelik hiç yazılmaz;
  `focus.visible()` ve `focus.modality()` yine çalışır.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureFocus, focus } from "march/managers";

// Our design system styles :focus-visible itself
configureFocus({ markRoot: false });

// Still available as a signal
const keyboardUser = () => focus.visible();
```

## Sık yapılan hatalar

- Bir diyalog açıkken yeniden yapılandırmak: tuzağı bırakılır ve odak geri verilmez.
- `markRoot`'u kapatıp March'ın odak halkalarının sürmesini beklemek: onlar bu niteliğe bağlıdır.
