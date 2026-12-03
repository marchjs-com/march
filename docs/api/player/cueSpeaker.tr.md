`cueSpeaker(cue)`, bir ipucunu kimin konuştuğunu söyler ve konuşan etiketi olmayan metni verir. Altyazı dosyaları konuşanı üç biçimde işaretler ve hepsini anlar: `speaker` alanı, biçimli metin içinde bir ses parçası (WebVTT `<v Ad>`) ya da metnin kendisine yazılmış bir SDH öneki (`ECE: Merhaba`).

## Ne zaman kullanılır

- Kendi altyazı satırınızı çiziyor, adı bir `SpeakerLabel` içine ve sözleri önek olmadan koymak istiyorsanız.
- İpuçlarını konuşana göre gruplamak için.
- Ses ipuçları için değil: bkz. `isSoundCue()`.

## Parametreler

- `cue`: bir `Cue`.

## Dönüş değeri

`{ name, text }`. `name`, `cue.speaker`'dan, yoksa `cue.spans` içindeki ilk ses parçasından gelir; ikisi de yoksa ve biçimli parça yoksa `AD: ` gibi bir önekten (tamamı büyük harfle yazılmış, en çok 24 karakterlik büyük harf, rakam, boşluk, nokta, kesme ya da tireden oluşan bir ad ve ardından iki nokta ile boşluk). Kimse adlanmadıysa `name` `null`'dır. `text`, yalnız bu son durumda önek çıkarılmış `cue.text` olur.

## Örnek

```tsx
import { cueSpeaker } from "march/player";

cueSpeaker({ start: 0, end: 2, text: "Merhaba", speaker: "Ece" }); // { name: "Ece", text: "Merhaba" }
cueSpeaker({ start: 0, end: 2, text: "MERT: Nasılsın?" }); // { name: "MERT", text: "Nasılsın?" }
cueSpeaker({ start: 0, end: 2, text: "Just text" }); // { name: null, text: "Just text" }
```

## Sık yapılan hatalar

- Karışık harfli bir önekin (`Ece: Selam`) ad sayılmasını beklemek: yalnız tamamı büyük harfli etiket sayılır (`ECE: Selam`); "Not: ..." gibi sıradan metinlere dokunulmaz.
- Adı bir ses parçasından aldıktan sonra `cue.text` kullanmak: sesli ipucunun metni değişmez.
