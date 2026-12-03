`linesToTrack(text, lang?)`, düz metni bir `CueTrack`'e çevirir: boş olmayan her satır için bir ipucu, 1,8 saniye uzunlukta, ikişer saniye arayla (ilki 0'da). Yapıştırılmış bir şiir ya da şarkı sözünün düzenleyicinin dokunarak zamanlayabileceği bir şeye dönüşme yoludur.

## Ne zaman kullanılır

- Bir şarkı sözü projesinin başında: sözleri yapıştırın, sonra üzerinde dokun-eşle çalıştırın.
- Bir metni ya da satır listesini göstermek veya dışa aktarmak için parçaya çevirmek.
- Zamanı zaten olan metin için değil: `march/captions` ayrıştırıcılarını kullanın.

## Parametreler

- `text`: metin. Satırlar `\n` ile biter (`\r` yok sayılır); her satır kırpılır, boş satırlar atlanır.
- `lang`: parçaya yazılan isteğe bağlı dil kodu.

## Dönüş değeri

i. satır için `{ start: i * 2, end: i * 2 + 1.8, text }` ipuçları olan, verildiyse `lang` taşıyan bir `CueTrack`. Zamanlar yer tutucudur: ardından `tapStamp()` kullanın ya da `CaptionEditor` içinde düzenleyin.

## Örnek

```tsx
import { linesToTrack } from "march/player";

const track = linesToTrack("Roses are red\n\nViolets are blue\nSugar is sweet", "en");
track.cues.length; // 3
track.cues[1]; // { start: 2, end: 3.8, text: "Violets are blue" }
```

## Sık yapılan hatalar

- Gerçek zamanlama beklemek: iki saniyelik aralık yalnız bir yer tutucudur.
- Kıtaları ayırmak için boş satır yapıştırıp boş ipuçları beklemek: boş satırlar atılır.
