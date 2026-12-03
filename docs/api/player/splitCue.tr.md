`splitCue(track, i, at?, caret?)`, `i` ipucunu ikiye böler. Bir zaman (`at`, genelde oynatma kafası), bir metin konumu (`caret`, metin kutusundaki imleç) ya da ikisini birden verin. Yalnız biri verilirse diğeri hesaplanır.

## Ne zaman kullanılır

- Bir ipucu düzenleyicisinde "Böl" düğmesi ya da `S` tuşu: oynatma kafasında ya da imlecte bölmek.
- Uzun bir alt yazıyı okunabilir iki satıra ayırmak.
- İki ipucunu yeniden birleştirmek için `mergeCues()` kullanın.

## Parametreler

- `track`: bir `CueTrack`.
- `i`: ipucunun sırası; olmayan ipucu parçayı ve sırayı değiştirmeden döndürür.
- `at`: kesilecek zaman, saniye. Yalnız `caret` varsa, kelime zamanı olan ipucunda onları izler, yoksa imlecin metin uzunluğundaki payını. İkisi de yoksa ipucunun ortası.
- `caret`: `cue.text` içindeki karakter konumu. Yalnız `at` varsa kelime zamanlarını izler, yoksa orantılı konuma en yakın boşluğu.

## Dönüş değeri

`{ track, index }`: yeni parça ve ikinci ipucunun sırası. İki yarı da diğer alanları korur; `spans` atılır ve `id` ikinci yarıya kopyalanmaz. Kesme zamanı her kenardan en az `MIN_CUE`'nun yarısı kadar uzak tutulur. İkisinde de kelime varsa kelime zamanları iki ipucu arasında paylaştırılır.

## Örnek

```tsx
import { splitCue } from "march/player";

const track = { cues: [{ start: 0, end: 4, text: "Good evening everyone, welcome back" }] };

// at the playhead (2 s): the text is cut at the nearest space
const a = splitCue(track, 0, 2);
a.track.cues.length; // 2, the second cue is a.track.cues[a.index]

// at the caret in the text box
const b = splitCue(track, 0, null, 21);
```

## Sık yapılan hatalar

- İkinci yarı için eski sırayı kullanmak: dönen `index` değerini (eski sıra artı bir) kullanın.
- Birbiriyle uyuşmayan hem `at` hem `caret` vermek: ikisi de verildiği gibi kullanılır, metin ve zaman uymayabilir; birini verin, diğeri onu izlesin.
