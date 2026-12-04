`PollCard`, bir kart içindeki ankettir: bir soru, cevapları ve oylar. Oy vermeden önce cevaplar birer seçenektir;
verdikten sonra her cevap, payına doğru büyüyen bir sonuç çubuğuna dönüşür, yüzde yukarı yuvarlanır, seçtiğine bir
onay işareti konur ve öndeki cevap öne çıkar. Çoktan seçmeli, oyu değiştirme, bitiş zamanı, nihai sonuçlar ve
sınavları da yapar.

## Ne zaman kullanılır

- Bir grup ya da topluluk için bir soru: nerede buluşalım, hangi tarih, hangi tasarım.
- Tek doğru cevabı olan bir sınav sorusu: `correct`'i ver.
- Yıldızlı puanlama ya da tek bir beğeni: bunun yerine **Rating** ya da **LikeButton** kullan.

## Nasıl çalışır

`options`, `{ id, label, votes, emoji?, voters? }[]`'dir ve canlı okunur: başkaları oy verip sayılar değişince
çubuklar yeni paylara doğru kayar. `voted` senin oy id'lerini tutar (`bind:voted`, bir sinyal, ya da içeride).

- **Oy verme.** Tek dokunuş oy verir (radyo seçenekleri). `multiple` ile seçenekler onay kutusu olur ve bir Oy ver
  düğmesi onları gönderir. Oy hemen görünür (senin sayıların artar), `onVote(ids)` çağrılır ve reddedilen bir promise
  onu geri alır.
- **Sonuçlar.** `results="after-vote"` (varsayılan) sen oy verene kadar çubukları gizler; `"always"` baştan gösterir;
  `"never"` yalnızca toplamı gösterir. `changeable` (varsayılan true) "Oyu değiştir" sunar.
- **Bitiş.** `closed` ya da geçmiş bir `endsAt` oy vermeyi durdurur ve "Final results" gösterir; öncesinde durum satırı
  ne zaman biteceğini söyler.
- **Sınav.** `correct` ile cevabın kesindir; doğru cevap yeşile, yanlış seçim kırmızıya döner.

## Prop'lar

- `question`, `options`, `voted`, `setVoted`, `onVote`, `multiple`, `changeable`, `results`.
- `closed`, `endsAt`, `correct`, `author`, `anonymous`, `voters`, `color`, `footer`.
- `labels` — bütün metinler (`total(n)`, `left(date)`, `voted(labels)` …); `motion`, `reveal` — animasyonlar.

## Örnek

```tsx
import { PollCard } from "march/ui";

function MeetupPoll() {
  let $options = [{ id: "park", label: "Park", votes: 4 }, { id: "cafe", label: "Café", votes: 2, emoji: "☕" }];
  let $mine: string[] = [];
  return <PollCard question="Where do we meet on Saturday?" options={$options} bind:voted={$mine}
    onVote={(ids) => api.vote("meetup", ids)} endsAt={nextFriday()} />;
}
```

## Sık yapılan hatalar

- Kendi oyunu `options`'a eklemek ve PollCard'ın da saymasına izin vermek: PollCard senin oyunu iyimser olarak ekler ve
  `options` değişir değişmez o katmanı bırakır; bu yüzden sunucuda oyun işlendikten sonra, oyunu bir kez içeren
  sayıları gönder.
- Onu bir puan ölçeği için kullanmak: anket cevapları karşılaştırır; 1–5 yıldız için Rating kullan.
