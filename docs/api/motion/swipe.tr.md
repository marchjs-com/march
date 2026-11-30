`swipe`, bir öğenin üzerinde parmak, kalem ya da fareyle yapılan hızlı bir savurmayı algılar ve hangi yöne gittiğini
söyler: `"left"`, `"right"`, `"up"` ya da `"down"`. Kendisi hiçbir şeyi hareket ettirmez; yalnızca hareketi bildirir, yani
savurmanın ne anlama geldiğine (sonraki fotoğraf, paneli kapat, satırı sil) sen karar verirsin. `use:` eylemi olarak
yazılmıştır: bir öğeye koyarsın, temizliği kendisi halleder.

## Ne zaman kullanılır

- Bir işi tek seferde başlatan kısa savurma: galeriler, bildirimi ya da alt paneli kapatma, "arşivlemek için kaydır".
- İçeriğin parmağı izlemesi gereken durumlar (sürüklenen kart, kaydırıcı): konumu izleyen ve geri yaylanabilen `drag`
  kullan. `swipe` yalnızca parmak kalktıktan sonra bildirir.
- Yalnızca fareyle ya da klavyeyle kullanılan arayüz: tek başına savurmaya güvenme; her zaman bir düğme de sun.

## Nasıl çalışır

Eylem, öğe üzerinde `pointerdown`, `pointerup` ve `pointercancel` olaylarını dinler. Basılınca işaretçiyi yakalar; böylece
parmak ya da fare öğenin dışında bırakılsa bile bırakma öğeye ulaşır. Tarayıcı işaretçiyi iptal ederse (hareketi kaydırma
sandıysa) hareket düşer ve hiçbir şey bildirilmez. Bırakıldığında işaretçinin basıldığı andan beri ne
kadar yol (`dx`, `dy`) ve ne kadar hızlı gittiğini ölçer. Daha uzun eksen en az `threshold` piksel (varsayılan 40)
gittiyse **ya da** işaretçi milisaniyede 0,5 pikselden hızlı hareket ettiyse (hızlı kısa savurma) savurma kabul edilir.
Daha yavaş ve daha kısa her şey dokunma ya da küçük titreme sayılır ve yok sayılır.

Kabul edilen hareket, daha çok gidilen eksene göre bildirilir: `|dx| > |dy|` ise yatay kazanır (`dx` pozitifse
`"right"`, değilse `"left"`); aksi halde dikey (`dy` pozitifse `"down"`, değilse `"up"`). Yani çaprazlar baskın yöne
çözülür. Seçenekler eylem başlarken bir kez okunur; reaktif değildir.

Öğenin kendi satır içi `touch-action` değeri yoksa eylem `touch-action: pan-y` ayarlar: yana savurmalar senindir, sayfa
yine dikey kayar.

Eylem temizleme işlevini döndürür; o da dinleyicileri kaldırır. JSX'te yalnızca `use:swipe={...}` yazarsın.

## Seçenekler

`use:swipe`'e verdiğin değer bir nesnedir:

- `onSwipe` - `(dir: "left" | "right" | "up" | "down") => void`; kabul edilen her savurmada bir kez çağrılır.
- `threshold` - savurma sayılması için gereken mesafe (piksel). Varsayılan 40.

`onSwipe` yoksa (ya da değer nesne değilse) hiçbir şey olmaz.

## Örnek

```tsx
import { swipe } from "march/motion";

function Gallery(props: { photos: string[] }) {
  let $index = 0;
  const go = (d: number) => { $index = Math.min(props.photos.length - 1, Math.max(0, $index + d)); };
  return <div
    class="gallery"
    // Allow vertical page scrolling but let us handle horizontal gestures.
    style="touch-action: pan-y"
    use:swipe={{ threshold: 60, onSwipe: (dir: string) => { if (dir === "left") go(1); else if (dir === "right") go(-1); } }}
  >
    <img src={props.photos[$index]} alt={`Photo ${$index + 1}`} />
    <button on:click={() => go(-1)}>Previous</button>
    <button on:click={() => go(1)}>Next</button>
  </div>;
}
```

## Sık yapılan hatalar

- Dikey savurmada `touch-action`'ı değiştirmemek: varsayılan `pan-y` dikey hareketleri tarayıcının kaydırmasına bırakır.
  Dikey savurma için öğeye `touch-action: pan-x`'i kendin ver; kendi satır içi değerin korunur.
- Bir işe yalnızca savurmayla ulaştırmak: dokunmatik ekranı olmayanlar ve yardımcı teknoloji kullananlar da aynı işi
  yapabilsin diye düğme ya da tuş da sun.
- Savururken canlı geri bildirim beklemek; bu eylem yalnızca bırakıldıktan sonra bir kez bildirir.
