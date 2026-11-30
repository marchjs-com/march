`key()` tüm sayfa için bir klavye kısayolu kaydeder: `key("mod+k", openPalette)`, kullanıcı Ctrl+K'ye (Mac'te ⌘K) basınca
odak hangi öğede olursa olsun `openPalette`'i çalıştırır. March'ın kısayolları tuttuğu tek yerdir; komut paleti, menüler
ve yardım pencereleri aynı kısayolları listeleyip gösterebilir.

## Ne zaman kullanılır

- Sayfa genelinde bir kısayol: aramayı açmak, kaydetmek, bir paneli kapatmak, bir yere atlamak.
- Yalnız bir bileşen ekrandayken var olan kısayol: `key()`'i bileşenin içinde çağır, bileşenle birlikte kaldırılır.
- Yalnız tek bir öğeye ait kısayol (odak içindeyken tepki veren bir düzenleyici): o öğedeki normal bir `on:keydown`
  daha basittir.
- Menülerde de göstereceğin bir **action()**: eyleme `key: "mod+backspace"` ver; menü ve palet kaydı ve etiketi senin
  yerine yapar.

## Nasıl çalışır

İlk çağrı `document` üzerine tek bir `keydown` dinleyicisi kurar; her kısayol ortak bir listedeki bir kayıttır.

- Bir tuşa basılınca liste **en yeniden eskiye** gezilir; eşleşen (değiştiriciler ve tuş, bkz. `parseKey`), denetimleri
  geçen ilk kayıt çalışır. Her basışta yalnızca bir kısayol çalışır; aynı kombinasyon için sonradan yapılan kayıt
  öncekini geçersiz kılar.
- Zaten işlenmiş (`defaultPrevented`) ya da metin birleştirme (IME) sırasındaki basışlar yok sayılır.
- Odak bir `<input>`, `<textarea>`, `<select>` ya da düzenlenebilir öğedeyken kısayollar `inInputs: true` vermedikçe
  **çalışmaz**.
- `when(e)` son denetimdir; false dönerse kayıt atlanır (daha eski eşleşme çalışabilir).
- Varsayılan olarak `fn` çalışmadan önce tarayıcının kendi eylemi engellenir (`preventDefault: false` buna dokunmaz).
- Bir sahibi (owner) varsa (bileşenin içinde), bileşen yok edilince kısayol kaldırılır. Dışında dönen fonksiyonu kendin
  çağırırsın.

## Parametreler

- `combo` — `"mod+k"`, `"shift+?"`, `"/"`, `"alt+arrowup"`. `mod` Apple cihazlarda ⌘, diğerlerinde Ctrl'dir. Tek akor;
  `"g u"` gibi diziler desteklenmez.
- `fn(e)` — `KeyboardEvent` ile çağrılır.
- `opts.when` — olay için ek koşul.
- `opts.description` — bir metin ya da metin döndüren fonksiyon (çevrilebilsin diye). Açıklaması olan kısayol
  `shortcuts()` listesinde görünür; yoksa yardım listelerine girmez.
- `opts.group` — `shortcuts()` için başlık (örn. "Editor").
- `opts.inInputs` — alanlarda yazarken de çalışsın (varsayılan false).
- `opts.preventDefault` — varsayılan true.

## Dönüş değeri

Kısayolu kaldıran bir fonksiyon.

## Örnek

```tsx
import { key, shortcuts } from "march/ui";

function Notes(props: { save: () => void }) {
  let $helpOpen = false;
  // removed automatically when Notes is removed from the page
  key("mod+s", props.save, { description: "Save", group: "Notes", inInputs: true });
  key("?", () => { $helpOpen = !$helpOpen; }, { description: "Show shortcuts" });
  return <div>
    <textarea />
    <If when={$helpOpen}>
      <ul>
        <For each={shortcuts()}>{(s) => <li>{s().label}: {s().description}</li>}</For>
      </ul>
    </If>
  </div>;
}
```

## Sık yapılan hatalar

- Aynı kombinasyonu iki yerde kaydedip yalnızca en yeninin çalışmasına şaşırmak.
- Form alanında yazarken de çalışması gereken bir "kaydet" kısayolunda `inInputs: true` unutmak.
- `key()`'i bir olay işleyicisinde ya da zamanlayıcıda çağırmak: o anda sahip yoktur; dönen fonksiyonu saklayıp
  çağırmazsan kısayol hiç kaldırılmaz.
- Dizi ya da tuş bırakma (key up) beklemek: yalnızca tuşa basılırken tek akorları işler.
