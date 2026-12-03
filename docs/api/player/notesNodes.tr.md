`notesNodes(text, options?)`, bir bölümün program notlarını güvenli DOM düğümlerine çevirir. Beslemeler notlara HTML, düz metin ya da Markdown koyar; bu işlev üçünü de kabul eder ve metni asla işaretleme olarak yazmaz. `onSeek` ile `12:34` gibi her zaman, oraya atlayan bir düğmeye dönüşür.

## Ne zaman kullanılır

- Bir beslemeden gelen bölüm notlarını, açıklamaları ya da yorumları kendi yerleşiminizde göstermek (`PodcastApp` bunu bölüm sayfası için yapar).
- Bağlantı içeren, zamanlarının aranabilir olmasını istediğiniz kullanıcı ya da üçüncü taraf metni.
- Zengin düzenleme için değil: okuma içindir.

## Parametreler

- `text`: notlar. HTML etiketleri içeriyorsa HTML olarak ayrıştırılır ve temizleyiciden geçirilir (yalnız izin verilen etiketler ve denetlenmiş bağlantılar kalır); değilse Markdown olarak okunur.
- `options.onSeek`: zaman düğmesine basılınca saniyeyle çağrılır. Yoksa zamanlar düz metin kalır.
- `options.label`: saat metnini (`"12:34"`) düğmenin erişilebilir etiketine çeviren işlev; çeviri için.

## Dönüş değeri

Bir öğeye eklenecek DOM `Node` dizisi. `m:ss`, `mm:ss` ve `h:mm:ss` biçimindeki zamanlar, bağlantılar içindekiler dışında düğme olur. Betik, olay işleyicisi ve güvenli olmayan bağlantı asla üretilmez.

## Örnek

```tsx
import { notesNodes } from "march/player";

const notes = "Intro 0:00\n\n- Guest story 12:34\n- Q&A 1:02:03\n\nMore at [our site](https://example.com).";

const nodes = notesNodes(notes, { onSeek: (sec) => player.seek(sec), label: (clock) => `Jump to ${clock}` });
document.querySelector("#notes")!.append(...nodes);
```

## Sık yapılan hatalar

- Sonucu `innerHTML` ile ayarlamak: düğüm döndürür; ekleyin (`el.append(...nodes)`).
- `onSeek` olmadan zaman verip düğme beklemek: geri çağrıyı vermelisiniz.
