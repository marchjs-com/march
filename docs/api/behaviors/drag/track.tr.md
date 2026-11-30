`track(el, options)`, bir **alan içindeki** işaretçi sürüklemesini ölçer ve konumu 0–1 oranı olarak bildirir. İşaretçinin
bir bölgeden değer seçtiği denetimlerin yapı taşıdır: renk karesi, kaydırıcı, eğri tutamağı, zaman çizelgesi oynatma
başı, kırpma çerçevesi. Alana basmak zaten bir konum bildirir; bu yüzden kaydırıcı çubuğuna tıklamak tutamağı oraya
atlatır, basılı tutup sürüklemek de güncellemeye devam eder.

## Ne zaman kullanılır

- Bir kutudaki ya da çizgi üzerindeki noktayla seçilen değer: **track()**.
- İşaretçinin katettiği mesafeyle bir şeyi taşımak ya da boyutlandırmak (kart, sütun): `draggable()` ya da `pointerDrag()`.
- Aynı denetimin klavye desteği: ok tuşlarını adıma çeviren **arrowStep(e)** ile kendiniz ekleyin.

## Nasıl çalışır

`track`, `el` üzerinde `pointerdown` dinler ve temizleme fonksiyonunu döndürür (mevcut sahiple birlikte de çalışır).
Basış, eşiği 0 olan bir `pointerDrag` başlatır; yani beklenmez: basışın kendisi ilk `onMove`'dur.

Geri çağrılarınıza verilen `TrackPoint` şunları taşır: `x` ve `y` (alan boyunca ve aşağı 0–1), `px` ve `py` (sol ve
üstten piksel), `dx` ve `dy` (basıştan beri piksel), alanın `rect`'i ve işaretçi `event`'i. Seçenekler:

- `onMove(p)` — zorunlu; basışta ve her harekette çağrılır.
- `onStart(p)` — basışta, ilk `onMove`'dan önce; bu basışı yok saymak için `false` döndürün.
- `onEnd(p, cancelled)` — işaretçi bırakılınca, sürükleme iptal edilince ya da basış düz tıklama olduysa.
  `cancelled`, Escape ya da `pointercancel` sonrası `true`'dur (değeri geri koy), aksi hâlde `false`.
- `area()` — oranları veren kutunun öğesi (varsayılan `el`). Küçük bir tutamağı dinleyip daha büyük bir çubuk
  üzerinde ölçerken işe yarar.
- `clamp` — `x` ve `y`'yi 0–1 içinde tutar (varsayılan true); kenarın ötesine sürüklemek değeri kenara sabitler.
  0'ın altı ya da 1'in üstü değer için `false` yapın.
- `rtl()` — sağdan sola yazıda `x`'i aynalamak için (0 sağ kenarda) true döndürün.
- `buttons` — sürüklemeyi başlatan fare düğmelerinin bit maskesi (varsayılan 1, yalnız birincil); dokunma ve kalem her
  zaman sayılır.

Basış `preventDefault()` çağırır; böylece sürüklerken metin seçilmez. Escape oturumu, `pointerDrag`'deki gibi bitirir.

## Örnek

```tsx
import { track, arrowStep } from "march/behaviors/drag";

function Slider(props: { value: number; onChange: (v: number) => void }) {
  return <div
    class="slider"
    role="slider"
    tabindex="0"
    aria-valuenow={props.value}
    use:track={[track, { onMove: (p) => props.onChange(Math.round(p.x * 100)) }]}
    on:keydown={(e) => {
      const s = arrowStep(e);                          // arrows / Home / End / Page keys
      if (!s) return;
      e.preventDefault();
      props.onChange(s.home ? 0 : s.end ? 100 : Math.min(100, Math.max(0, props.value + s.dx)));
    }}
  />;
}
```

## Sık yapılan hatalar

- Konum isterken `p.dx` okumak: `x` ve `y` konum, `dx` ve `dy` mesafedir.
- `onEnd`'in yalnız sürüklemeden sonra çalışmasını beklemek: düz tıklamada da çalışır.
- Çok küçük bir öğe üzerinde ölçmek: oranlar `area()`'nın kutusundan gelir; tutamağı değil çubuğu verin.
