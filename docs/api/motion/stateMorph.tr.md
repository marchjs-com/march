`stateMorph`, bir düğmeyi bir eylemin durumları arasında gezdirir: boşta, yükleniyor, başarılı ve hata. `"loading"`
verince düğme daralıp dönen bir daireye dönüşür; `"success"`'te yeşile döner ve onay işareti çizer; `"error"`'da kırmızıya
döner, çarpı çizer ve sallanır; `"idle"` onu eski haline getirir. "Kaydet", "Gönder" ya da "Öde" için ayrı bir toast
ya da yükleme bileşeni olmadan, net ve tek bakışta anlaşılan geri bildirim verir.

## Ne zaman kullanılır

- Tek bir asenkron eylem başlatan ve sonucu kişinin bastığı yerde göstermesi gereken düğme: **stateMorph**.
- Yalnızca "meşgul" göstermek yetiyorsa `loading` ile standart `Button` yeter: zaten döner simge gösterir ve kendini
  devre dışı bırakır.
- Söz gerektiren iletiler (neyin başarısız olduğu, nasıl yeniden denenir): düğmenin yanında toast ya da satır içi ileti.

## Nasıl çalışır

Durum değiştikçe `stateMorph(el, state, options)` çağırırsınız; fonksiyon animasyonu ve defter tutmayı yapar.

- İlk çağrı öğeye iki çocuk ekler: görsel olarak gizli bir canlı bölge (`aria-live="polite"`) ve bir SVG simge tutucu
  (`.m-state-icon`). Özgün genişliği ve köşe yarıçapını hatırlar; böylece `"idle"` onları aynen geri getirir.
- `data-m-state="loading" | "success" | "error"` yazar (boşta kaldırılır); `motion.css` bunu etiketi gizlemek, simgeyi
  ortalamak ve düğmeyi temanın başarı ve tehlike renkleriyle boyamak için kullanır.
- `loading`: genişlik ve yarıçap bir daireye (genişliği yüksekliğine eşitlenir) animasyonlanır ve bir yay sonsuza dek döner;
  düğme `aria-busy` ve `aria-disabled` alır; ikinci basış kullanılamaz diye duyurulur (tıklama işleyicisi de
  korumalı olmalıdır).
- `success` / `error`: daire korunur, onay ya da çarpı çizgi çizgi çizilir; hatada düğme sallanır.
- `idle`: doğal genişliğine yaylanarak döner ve etiket geri gelir.
- Ekran okuyucular canlı bölgeyi duyar: varsayılan olarak çevrilmiş "Loading", "Done" ve "Failed", ya da kendi
  `labels`'ınız.
- Azaltılmış hareket: motor temel olmayan animasyonları anında bitirir; durumlar hareketsiz değişir ve konfeti hiç
  çalışmaz.

Ana boyut animasyonunun `Playback`'ini döndürür. Öğe statikse `position: relative` yapılır. Animasyon hareket
motorunda çalışır (genel hız ve duraklatma geçerlidir).

## Parametreler

- `el` — düğme öğesi.
- `state` — `"idle"`, `"loading"`, `"success"` ya da `"error"` (`ButtonState`).
- `options.duration` — dönüşümün ms'si, varsayılan 420.
- `options.confetti` — başarıya geçişte düğmeden konfeti patlaması (`march/fx`'ten gerektiğinde yüklenir, renkler marka
  belirteçlerinden; azaltılmış harekette atlanır).
- `options.labels` — durum başına ekran okuyuculara duyurulan metin, örn. `{ success: "Saved" }`.

## Dönüş değeri

Bir `Playback`.

## Örnek

```tsx
import { stateMorph } from "march/motion";

function SaveButton(props: { save: () => Promise<void> }) {
  let btn: HTMLButtonElement;
  const run = async () => {
    stateMorph(btn, "loading");
    try {
      await props.save();
      stateMorph(btn, "success", { labels: { success: "Saved" }, confetti: true });
    } catch {
      stateMorph(btn, "error", { labels: { error: "Could not save" } });
    }
    // back to normal after a moment
    setTimeout(() => stateMorph(btn, "idle"), 1600);
  };
  return <button bind:this={btn} on:click={run}>Save</button>;
}
```

## Sık yapılan hatalar

- Yüklenirken tıklamayı korumamak: `aria-disabled` işleyiciyi durdurmaz; durumu kendiniz denetleyin.
- Düğme bir durumdayken metnini değiştirmek: etiket durum tarafından gizlenir; `idle`'dan geri yükleyin.
- Hiç `idle`'a dönmemek: hatadan sonra kişi yeniden deneyemez; zamanlayın ya da sonraki basışta sıfırlayın.
