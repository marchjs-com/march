`TimedComments`, bir parçanın anlarına iğnelenmiş yorumları gösterir. Avatarlar, bir dalga biçiminin üstünde, iz boyunca zamanlarında durur; üzerine gelmek ya da odaklanmak yorumu bir balonda gösterir; parça çalarken şu anki zamandaki yorum kendiliğinden belirir; bir basış oraya atlar. Birbirinden ayırt edilemeyecek kadar yakın yorumlar sayılı tek bir iğnede toplanır ve liste olarak açılır. Oklar iğneler arasında gezer ve bir alan, yazmaya başladığınız ana bir yorum ekler.

## Ne zaman kullanılır

- Anlarda sosyal yorumları olan ses ya da video ("2:10'daki solo").
- Her notun bir zamana ait olduğu bir kayıt üzerinde inceleme ve geri bildirim.
- Zamansız genel yorumlar için normal bir yorum listesi kullanın.

## Nasıl çalışır

`comments` (`{ time, text, name, avatar?, color?, id? }` listesi) ve bir `player`, ya da `onSeek` ile `time` ve `duration` verin. İğnelerin altındaki iz bir `Seekbar`'dır; bir `waveform` yuvası ya da gerçek bir `Waveform` verilene dek yalın çubuklar olarak çizilen `peaks` verin. Üst üste binecek iğneler, gerçek iz genişliği kullanılarak `clusterComments()` ile gruplanır. `onAdd(text, at)` yeni bir yorum alır ve `me` onu yazan kişidir; nasıl saklayacağınıza siz karar verirsiniz. `labels` metinleri değiştirir.

## Prop'lar

- `comments` (zorunlu): Yorumlar.
- `player`: Okunacak ve sarılacak oynatıcı (march/av).
- `time`: Oynatıcı yokken güncel zaman (saniye).
- `duration`: Oynatıcı yokken süre (saniye).
- `playing`: Oynatıcı yokken: çalıyor mu (yorumlar açılır).
- `onSeek`: Gidilecek zamanla çağrılır.
- `waveform`: Dalga biçimi düğümü ya da `(width) => düğüm`.
- `peaks`: `waveform` yoksa çubuk çizilen tepeler.
- `onAdd`: Yeni yorumun metni ve zamanıyla çağrılır; alanı gösterir.
- `add`: Alan (varsayılan: `onAdd` varsa).
- `me`: Alanın yanında siz.
- `popup`: Çalarken güncel andaki yorum kendiliğinden açılır (varsayılan true).
- `popupMs`: Açılan yorumun kalma süresi (ms, varsayılan 3500).
- `cluster`: Bundan yakın iğneler birleşir (px, varsayılan 28; 0 = asla).
- `announce`: Açılan yorumları sesli oku (varsayılan false).
- `size`: Çubuk ve avatar boyutu.
- `format`: Saat metni.
- `renderComment`: Bir yorum için kendi balon içeriğiniz.
- `motion`: Balonlar açılır, iğneler zıplar; false sabit.
- `labels`: Kendi metinleriniz.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { TimedComments } from "march/player";

let $comments = [
  { id: "1", time: 130, text: "The solo!", name: "Ada" },
  { id: "2", time: 131, text: "Goosebumps", name: "Mert" },
];

export const Comments = (p: { player: any }) => (
  <TimedComments
    player={p.player} comments={() => $comments} me={{ name: "Ece" }}
    onAdd={(text, at) => ($comments = [...$comments, { id: String(Date.now()), time: at, text, name: "Ece" }])}
  />
);
```

## Sık yapılan hatalar

- Yorumu listenize yalnız sunucudan `onAdd` dönünce ekleyip iyimser güncellemeyi unutmak: insanlar hiçbir şey olmadığını sanır. Hemen ekleyin, sonra düzeltin.
- `comments` değerlerini kimliksiz vermek: iğneler ve anahtarlar varsa `id` kullanır; her yoruma bir `id` verin.
