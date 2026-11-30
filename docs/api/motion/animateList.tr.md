`animateList(container, options)` bir listeyi canlı gösterir. Bir kapsayıcıyı izler; çocuklar eklendiğinde, silindiğinde
ya da yeri değiştiğinde onları animasyonlar: yeni öğeler girer, silinenler çıkar, konumu değişen her öğe eski yerinden
yeni yerine kayar. DOM üzerinde çalıştığı için çocukların nasıl üretildiği önemli değildir (`<For>`, bir döngü, başka
bir kütüphane).

Bu olmadan liste tek karede değişir: satırlar aniden belirir, kaybolur ve yeni yerlerine sıçrar. Sıralama, süzme ya da
silme sonrasında ne olduğunu takip etmek zorlaşır.

## Ne zaman kullanılır

- Öğeleri değişen yapılacaklar listesi, tablo satırları, kart ızgarası, akış: **animateList**.
- Zaten var olan öğelerin yalnızca girişi (sayfa açılırken karoların art arda belirmesi): aynı modüldeki
  **staggerIn**.
- Tek bir öğenin belirmesi ya da kaybolması: `transition:` yönergesi ya da **animate**.
- `<For each={$items} key="id" animate>` yazdığınızda şablon taşıma animasyonunu zaten yapar; kendiniz doldurduğunuz
  kapsayıcılar ya da buradaki hazır ayarlar (preset) ve hayalet çıkışlar için `animateList` kullanın.

## Nasıl çalışır

`animateList`, kapsayıcının doğrudan çocukları üzerinde bir `MutationObserver` (`childList`) ve bir `ResizeObserver`
kullanır. Her çocuğun kutusunu (konum ve boyut) hatırlar. Her değişiklikte yeni yerleşimi hatırlanan ile karşılaştırır:

- **Giriş**: yeni çocuklar `enter` ayarını oynatır (varsayılan `"scale"`). Birden çok çocuk birlikte gelirse her biri
  `stagger` ms daha geç başlar.
- **Çıkış**: silinen çocuk DOM'dan zaten çıkmıştır; bu yüzden fonksiyon eski yerinde, `inert` ve `aria-hidden` bir
  kopyasını ekler ve `exit` ayarını (varsayılan `"fade"`) bu kopyada oynatır; bitince kopya kaldırılır. Ekran
  okuyucular ve odak sırası bu kopyayı görmez.
- **Taşıma**: yerinde kalıp konumu değişen her çocuk eski konumundan yenisine kayar (FLIP tekniği); `easing`
  varsayılanı `"expo"`dur. Uçuş halinde yakalanan çocuk ekrandaki yerinden başlar; art arda hızlı değişimlerde sıçrama
  olmaz.
- Azaltılmış harekette hiçbir şey animasyonlanmaz; liste sadece değişir.
- Kapsayıcının `position` değeri `static` ise fonksiyon onu `relative` yapar (çıkış kopyaları içinde mutlak konumlanır).
- `MutationObserver` olmayan ortamda (sunucu tarafı render) hiçbir şey yapmaz ve boş bir fonksiyon döndürür.

## Parametreler

- `container` (`HTMLElement`): çocukları izlenen ebeveyn. Yalnız doğrudan çocuklar sayılır.
- `options` (`ListOptions`, hepsi isteğe bağlı):
  - `enter`: yeni çocuklar için ayar: `"fade" | "scale" | "rise" | "slide" | "pop" | "flip"` ya da hiç istemiyorsanız
    `false`. Varsayılan `"scale"`.
  - `exit`: silinen çocuklar için aynı değerler ya da `false`. Varsayılan `"fade"`.
  - `move` (boolean): konum değişimini animasyonla. Varsayılan `true`.
  - `duration` (ms): giriş ve taşıma süresi; çıkış bunun %70'i kadardır. Varsayılan 420.
  - `easing`: taşıma easing'i. Varsayılan `"expo"`; giriş ayarları kendi easing'ini getirir (`"pop"` yaylanır,
    `"flip"` `"back"` kullanır, diğerleri `"out"`).
  - `stagger` (ms): birlikte giren öğeler arasındaki gecikme. Varsayılan 30.

`"slide"` ayarı metin yönünü izler (sağdan-sola düzenlerde sağdan gelir).

## Dönüş değeri

İzlemeyi durduran, gözlemcileri kapatan ve süren animasyonları iptal eden bir fonksiyon. Liste kaldırıldığında çağırın;
ya da `animateList`'i eylem (action) olarak kullanın, March sizin yerinize çağırır.

## Örnek

```tsx
import { animateList } from "march/motion";

function Todos() {
  let $todos = [{ id: 1, text: "Write docs" }, { id: 2, text: "Ship it" }];

  return (
    <div>
      <button on:click={() => ($todos = [...$todos].reverse())}>Reverse</button>
      <button on:click={() => ($todos = $todos.slice(1))}>Remove first</button>
      {/* As an action: starts with the element and stops when it is removed */}
      <ul use:animateList={{ enter: "rise", exit: "slide", stagger: 40 }}>
        <For each={$todos} key="id">{(todo) => <li>{todo().text}</li>}</For>
      </ul>
    </div>
  );
}
```

## Sık yapılan hatalar

- Çocuklara kendi CSS `transform`'unuzu ya da ağır animasyonlar vermek; taşıma animasyonu hareket eden çocuklara
  `transform` yazar ve çakışır.
- Torunların animasyonlanmasını beklemek: yalnız `container`'ın doğrudan çocukları izlenir.
- Kararsız anahtarlar yüzünden `<For>`'un tüm satırları yeniden oluşturması: o zaman her satır "taşındı" yerine
  "silindi ve eklendi" olur. `<For>`'a `key` verin.
- `animateList`'i bileşen içinde elle çağırıp döndürdüğü fonksiyonu çağırmayı unutmak.
