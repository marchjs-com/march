`replaceText(track, find, replace, options?)`, ipuçlarındaki bir metnin her geçtiği yeri değiştirir ve kaç tane değiştirdiğini söyler. Düzenleyicinin bul ve değiştir özelliğindeki "Tümünü değiştir"dir.

## Ne zaman kullanılır

- Bütün bir parçada bir adı ya da yazımı düzeltmek.
- Yalnız seçili satırlarda değiştirmek (`options.indexes`).
- Tek bir ipucunu elle değiştirmek için `setCue()` kullanın.

## Parametreler

- `track`: bir `CueTrack`.
- `find`: bulunacak metin; özel karakterler harfiyen aranır. Boş `find` hiçbir şey yapmaz.
- `replace`: yeni metin, harfiyen kullanılır (`$1` genişletilmez).
- `options.matchCase`: büyük harfleri tam eşle (varsayılan false).
- `options.indexes`: yalnız bu konumlardaki ipuçları (varsayılan: hepsi).

## Dönüş değeri

`{ track, count }`: yeni parça ve değişiklik sayısı. Değişen ipucu biçimli parçalarını kaybeder. Kelime zamanları yalnız değişiklik kelimelerde de yapılabiliyor ve hâlâ metni yazıyorsa korunur; aksi halde atılır.

## Örnek

```tsx
import { replaceText } from "march/player";

const track = { cues: [{ start: 0, end: 2, text: "Istanbul calling" }, { start: 3, end: 5, text: "istanbul again" }] };

const r = replaceText(track, "istanbul", "İstanbul");
r.count; // 2 (case is ignored by default)
r.track.cues.map((c) => c.text); // ["İstanbul calling", "İstanbul again"]

replaceText(track, "Istanbul", "X", { matchCase: true, indexes: [0] }).count; // 1
```

## Sık yapılan hatalar

- Karaoke zamanlı kelimelerde değiştirip `words` kaybolunca şaşırmak: yeni metin artık zamanlarla hizalanmaz.
- `replace` içinde `$&` ya da `$1` kullanmak: yazıldığı gibi eklenir.
