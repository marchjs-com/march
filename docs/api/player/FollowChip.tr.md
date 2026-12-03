`FollowChip`, çalan bir zamanı izleyen görünümün (şarkı sözü, döküm, canlı günlük) "şimdiye dön" çipidir. Okuyucu etkin satırdan uzaklaştığında görünür, oku "şimdi"nin olduğu yönü gösterir ve bir basış görünümü geri getirir.

## Ne zaman kullanılır

- `scrollFollower()` kullanan kendi eşzamanlı görünümünüz; `LyricsView` ve `TranscriptView` çiplerini zaten içerir.
- "En yeniye atla" eylemi olan her kayan akış.
- Genel bir yüzen eylem düğmesi değildir: yalnız izleme deseni için vardır.

## Nasıl çalışır

Çip, `show` true olduğunda çizilen bir düğmedir. `direction` (`"up"` ya da `"down"`) okunu etkin satıra çevirir. Bir izleyiciyle eşleyin: `scrollFollower(viewport)` `following()`, `away()` ve `back()` verir; bunlar `show={() => !f.following()}`, `direction={f.away}` ve `onClick={f.back}` olur. Görününce hareket motoruyla kayarak girer (azaltılmış harekette değil). `placement`, görünümün üstüne ya da altına koyar.

## Prop'lar

- `show`: true iken görünür (okuyucu uzaklaştı).
- `direction`: "Şimdi"nin yönü: "down" (varsayılan) ya da "up"; oku seçer.
- `onClick`: Basınca çağrılır: görünümü geri getir.
- `label`: Metin (varsayılan "Şimdiye dön").
- `icon`: Kendi ikonunuz ya da false (varsayılan şimdiye doğru ok).
- `tone`: Çip tonu (varsayılan "primary").
- `placement`: "bottom" (varsayılan), "top" ya da "inline".
- `motion`: false (ya da azaltılmış hareket): anında görünür.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { FollowChip, scrollFollower } from "march/player";

export const Feed = () => {
  let viewport!: HTMLElement;
  const f = () => scrollFollower(viewport, { current: () => viewport.querySelector<HTMLElement>(".is-now") });
  return (
    <div style={{ position: "relative" }}>
      <div bind:this={viewport} style={{ overflow: "auto", height: 320 }}>{/* rows */}</div>
      <FollowChip show={() => !f().following()} direction={f().away} onClick={f().back} />
    </div>
  );
};
```

## Sık yapılan hatalar

- Çipi kayan öğenin içine koymak: kayıp gider; görünümün üstünde konumlanmış bir sarmalayıcıya koyun.
- `direction` vermeyi unutmak: ok "şimdi"nin nerede olduğunu söyleyemez.
