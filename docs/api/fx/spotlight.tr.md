`spotlight`, bir öğede fare imlecinin altına yumuşak bir ışık çemberi koyan bir eylemdir (`use:` ile bağladığınız bir
fonksiyon); bir kart üzerinde gezinen el feneri gibi. Kartlar, döşemeler ve fiyat tabloları için küçük bir üzerine
gelme süsüdür.

## Ne zaman kullanılır

- İmlece parlamayla tepki vermesi gereken kartlar ya da döşemeler: **spotlight**.
- Öğenin kendisini eğen ya da çeken hareket: `hoverParallax` ya da `tilt` gibi hareket yardımcıları.
- Durağan süs arka plan: `Aurora` ya da `Noise`.

## Nasıl çalışır

`spotlight(el)` öğe oluşturulurken bir kez çağrılır:

1. Öğeye `m-spotlight` sınıfını ekler: `position: relative` ve temanın birincil renginin %22 opaklıktan saydama
   solduğu bir `radial-gradient(240px circle at var(--m-spot-x) var(--m-spot-y), …)` ile dolu bir `::before` katmanı
   (`inset: 0`, `pointer-events: none`, `border-radius: inherit`).
2. Öğede `pointermove` dinler ve imlecin öğenin sol üst köşesine göre konumunu `--m-spot-x` ve `--m-spot-y` CSS
   değişkenlerine (piksel olarak) yazar. Yalnız bu iki değişken değişir; tarayıcı gradyanı yeniden boyar, yerleşim
   yeniden hesaplanmaz.
3. Dinleyiciyi kaldıran bir temizlik fonksiyonu döndürür; March onu öğenin sahibi yok edilince çağırır.

İmleç ilk kez oynamadan önce değişkenler tanımsızdır ve ışık öğenin ortasındadır (`50% 50%`). Dokunmatik kaydırmayı özel
biçimde izlemez: öğedeki her `pointermove` konumu günceller (dokunma ve kalem dahil) ve ışık imleç bir sonraki hareketine
kadar son bıraktığı yerde kalır.

Biçimlendirme notu: yarıçapı, boyutu ya da rengi CSS'i ezerek değiştirin (örneğin
`.m-spotlight::before { background: radial-gradient(400px circle at var(--m-spot-x) var(--m-spot-y), #fff3, transparent 70%) }`).
Sınıf eklenir ama temizlikle kaldırılmaz.

## Parametreler ve dönüş değeri

`el`: ışık verilecek öğe. `() => void` döndürür; yani temizliği. `use:` yönergesiyle onu kendiniz çağırmazsınız.

## Örnek

```tsx
import { spotlight } from "march/fx";
import "march/fx/fx.css";

function Features(props: { items: { title: string; text: string }[] }) {
  return (
    <ul class="grid">
      <For each={props.items}>
        {(f) => (
          // Each card gets its own light that follows the pointer
          <li class="card" use:spotlight>
            <h3>{f().title}</h3>
            <p>{f().text}</p>
          </li>
        )}
      </For>
    </ul>
  );
}
```

## Sık yapılan hatalar

- Fonksiyonu içe aktarıp stil dosyasını almamak: ışık saf CSS olduğu için `march/fx/fx.css` olmadan (paketlenmiş
  uygulamada modül onu sizin için içe aktarır) hiçbir şey çizilmez.
- `absolute` ya da `sticky` kalması gereken bir öğede kullanmak: `.m-spotlight` `position: relative` verir; kendi
  kuralınızın baskın olmasını sağlayın.
- Dokunmatik cihazlarda imleç hareketi olmadan parlama beklemek: yalnız bir `pointermove`'dan sonra görünür.
