`viewTransition(update)` bir DOM değişikliğini tarayıcının View Transition özelliğiyle çalıştırır: tarayıcı eski durumun
resmini çeker, işlevinin sayfayı değiştirmesine izin verir, yeni durumun resmini çeker ve iki resim arasında compositor
üzerinde çapraz solma ya da dönüşüm yapar. Değişikliği sıradan kod olarak yazarsın (listeyi yeniden sırala, paneli değiştir,
yerleşimi çevir) ve her öğeyi tek tek canlandırmadan akıcı bir geçiş elde edersin. View Transitions olmayan yerde
değişiklik doğrudan olur.

## Ne zaman kullanılır

- Sayfanın büyük kısımlarını yeniden düzenleyen ya da değiştiren ve aksi halde titreyecek değişiklikler: ızgaradan listeye
  geçmek, sekme paneli değişimi, galeriyi sıralamak, ayrıntı görünümü açmak.
- Rotalar arası sayfa gezinmesi: zaten View Transitions kullanan ve yön ile varyant ekleyen `pageTransitions()`.
- Tüm sayfanın yeniden stillenmesi (koyu mod, renk teması): dairesel açılış için `themeWave()`.
- Başı ve sonu belli tek bir öğe: sıradan `animate()`.

## Nasıl çalışır

`viewTransition` `async`tir ve geçiş bittiğinde çözülür. Adımlar:

1. Tarayıcıda `document.startViewTransition` yoksa, kullanıcı azaltılmış hareket istiyorsa ya da "hepsini duraklat" açıksa
   yalnızca `update()` işlevini bekler ve döner: değişiklik olur, animasyon olmaz.
2. Aksi halde `document.startViewTransition(update)` çağırır. Tarayıcı eski sayfanın anlık görüntüsünü alır, `update`
   işlevini çalıştırır (asenkron olabilir; tarayıcı bekler), yeni sayfanın anlık görüntüsünü alır ve ikisi arasında
   canlandırır (varsayılan çapraz solma).
3. `update` bitip geçiş sona erene kadar bekler. Tarayıcının kendi söz'lerinin başarısızlıkları (atlanan ya da kesilen
   geçiş) döndürülen sözü asla reddettirmez. `update` içinde atılan hata farklıdır: hem bu yolda hem desteği olmayan yolda döndürülen sözü reddettirir.

Varsayılan solma CSS'te `::view-transition-old(root)` ve `::view-transition-new(root)` ile ayarlanır. Tek bir öğenin eski
ve yeni yeri arasında süzülmesi için iki tarafta da ona bir `view-transition-name` ver (örneğin
`style="view-transition-name: card-7"`); tarayıcı onu taşır ve boyutlandırırken sayfanın geri kalanı çapraz solar. Adlar
her an benzersiz olmalıdır.

## Parametreler

- `update` - `() => void | Promise<void>`: DOM'u (ya da DOM'u eşzamanlı güncelleyen sinyalleri) değiştiren işlev. Döndüğünde
  yeni durum DOM'da olmalıdır.

## Dönüş değeri

Geçiş bittiğinde (geçiş yoksa güncellemeden hemen sonra) çözülen bir söz.

## Örnek

```tsx
import { viewTransition } from "march/motion";

function Gallery(props: { photos: { id: number; src: string }[] }) {
  let $grid = true;
  const toggle = () => viewTransition(() => { $grid = !$grid; });
  return <section>
    <button on:click={toggle}>{$grid ? "Show as list" : "Show as grid"}</button>
    <ul class:grid={$grid} class:list={!$grid}>
      <For each={props.photos} key="id">{(p) =>
        // The same name on the same photo before and after: the browser moves it between layouts.
        <li style={{ "view-transition-name": `photo-${p().id}` }}><img src={p().src} alt="" /></li>}
      </For>
    </ul>
  </section>;
}
```

## Sık yapılan hatalar

- Aynı anda iki öğeye aynı `view-transition-name` vermek: geçiş atlanır. Adları benzersiz yap (kimliği ekle).
- Değişikliği `update` dışında, örneğin `viewTransition`'ı çağırmadan önce yapmak: tarayıcı fark görmez.
- `update` içinde DOM güncellemesi sonradan olan bir durum değiştirmek: yeni resim çok erken çekilir. `update` DOM hazır
  olunca çözülen bir söz döndürsün ya da DOM'u eşzamanlı güncelle.
- Azaltılmış harekette çalışmasını beklemek; bilerek çalışmaz.
