`scrollFollower(viewport, options?)`, bir kaydırma alanının oynayan bir şeyin etkin öğesini izlemesini sağlar: şu anki şarkı sözü satırı, konuşulan paragraf, son günlük satırı. Etkin öğe, görünümün üst üçte birine yakın bir çizgiye yay hareketiyle kayar; okuyucu elle kaydırır kaydırmaz izleme durur, görünüm onlarla hiç savaşmaz ve `FollowChip` geri dönüş yolu sunar.

## Ne zaman kullanılır

- `LyricsView` ve `TranscriptView` davranışına ihtiyaç duyan kendi eşzamanlı görünümünüz (şarkı sözü, döküm, canlı günlük) için.
- "Şimdi" öğesinin hareket ettiği ve okuyucunun başka yere bakabildiği her yerde.
- Sabit bir "görünüme kaydır" için değil: onun için düz `scrollIntoView` kullanın.

## Parametreler

- `viewport`: kayan öğe.
- `options.align`: etkin öğenin ortasının gideceği yer, görünüm yüksekliğinin kesri, varsayılan `0.4`.
- `options.current`: "şimdi" olan öğeyi döndüren işlev; `back()` ve yönü söylemek için kullanılır.
- `options.quiet`: bir işlev; true döndürürse (azaltılmış hareket) görünüm kaymak yerine atlar.
- `options.resume`: okuyucu durduktan kaç milisaniye sonra kendiliğinden yeniden izleyeceği; varsayılan hiç (düğme geri getirir).
- `options.spring`: kaymanın `{ stiffness, damping }` değerleri, varsayılan 80 ve 18.

## Dönüş değeri

Bir `ScrollFollower`: `following()` (izlerken true), `away()` (`"up"` ya da `"down"`: okuyucunun görünümünden "şimdi"nin yönü), `follow(el, jump?)` (bir öğeye kay ya da atla; duraklatılmışken yok sayılır), `back()` (yeniden izle ve `current()`'a kay), `pause()` ve `mark()` (kendinizin verdiği kaydırma konumunun okuyucunun olmadığını bildirir). Tekerlek, dokunma, kaydırma ve gezinme tuşlarını dinler; kendi yaptığı kaydırmalar okuyucununki sanılmaz.

## Örnek

```tsx
import { FollowChip, scrollFollower } from "march/player";

const viewport = document.querySelector<HTMLElement>(".lyrics")!;
const f = scrollFollower(viewport, { current: () => viewport.querySelector<HTMLElement>(".is-active") });

// every time the active line changes
export const onActive = (el: HTMLElement) => f.follow(el);

export const Chip = () => <FollowChip show={() => !f.following()} direction={f.away} onClick={f.back} />;
```

## Sık yapılan hatalar

- İzlerken `scrollTop` değerini kendiniz ayarlayıp `mark()` çağırmamak: izleyici okuyucunun kaydırdığını sanıp durur.
- `current` vermeyi unutmak: `back()` ve `away()` işaret edecek bir şey bulamaz.
