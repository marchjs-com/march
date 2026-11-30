`action()` bir kullanıcı komutunu **bir kez** tanımlar: etiketi, ne yaptığı ve çevresindeki kurallar (kim yapabilir, önce
sorulsun mu, geri alınabilir mi). Geriye arayüzün her yerinin çizebileceği bir nesne döner. Aynı eylemi gösteren bir düğme,
bir tablo satır menüsü, bir toplu işlem çubuğu ve komut paleti birebir aynı davranır: izin denetimi, onay penceresi, meşgul
durumu, hata bildirimi ve "Geri al" bildirimi her tıklama işleyicisine kopyalanmak yerine tek yerde yazılır.

## Ne zaman kullanılır

- Birden fazla yerde görünen ya da yıkıcı, izne bağlı veya geri alınabilir bir komut ("Kullanıcıyı sil", "Arşivle",
  "Yayınla"): **action**.
- Yalnız yerel durumu değiştiren tek seferlik bir tıklama (panel açmak, sekme değiştirmek): bir `Button` üzerinde düz `on:click` işleyicisi.
- Eylemi çizmek için: `<ActionButton action={a} args={[row]} />`, bir menü ya da tablo `actions` listesi ya da komut paleti.
  Koddan çalıştırmak için: `await a.run(row)`.

## Parametreler

`action(label, fn, options?)`

- `label`: metin ya da metin döndüren bir fonksiyon (dile uyabilsin diye). Aynı zamanda pencere başlığı ve onay düğmesinin metnidir.
- `fn(...args)`: işi yapar, söz (promise) döndürebilir. Sonucu `success` ve `undo`'ya geçirilir. Hata fırlatırsa hata
  bildirimi gösterilir ve çağırana yeniden fırlatılır. `reason` seçeneğiyle yazılan gerekçe **son** bağımsız değişken olarak eklenir.
- `options`:
  - `confirm`: `true`, bir mesaj ya da `(...args) => mesaj | false`. Çalışmadan önce "Emin misiniz?" (ya da sizin metniniz) sorar.
  - `danger`: pencerede kırmızı görünüm verir ve tek başına, `confirm` olmasa bile onay sormayı zorunlu kılar.
  - `reason`: sayı (en az karakter) ya da `{ min, title }`. Yazılı bir gerekçe ister (varsayılan en az 10) ve kullanıcı
    pencereyi kapatırsa iptal eder.
  - `undo(result, ...args)`: verilirse başarı bildirimine, onu çağıran bir "Geri al" düğmesi eklenir. `success` metni
    olmasa bile bildirim gösterilir ("Done").
  - `can`: izin denetimi (bkz. `access`): izin yoksa `run()` "You are not allowed to do this." gösterir ve hiçbir şey
    yapmaz; `visible()` ve `allowed()` bunu bildirir, menüler eylemi gizleyebilir.
  - `key`: menülerde ve düğmelerde gösterilen kısayol (örneğin `"mod+backspace"`).
  - `icon`, `group`, `keywords`: düğme, menü ve palet tarafından kullanılır (ikon, bölüm, arama sözcükleri).
  - `success`: bildirim metni, `(result) => metin` fonksiyonu ya da bildirim istemiyorsanız `false` / boş.
  - `hidden(...args)` / `disabled(...args)`: çağrıya göre kurallar.
  - `id`: kalıcı bir kimlik (varsayılan: etiket metinse etiket).

## Dönüş değeri

Bir `Action` nesnesi: `label()`, `busy()` (tepkisel: çalışıyor mu?), `allowed()` (tepkisel: kullanıcının izni var mı?),
`visible(...args)`, `disabled(...args)` (meşgulken ya da kuralınıza göre true) ve `run(...args)`; `run` sonucu ya da
iptal edildiğinde, reddedildiğinde veya zaten çalışıyorsa `undefined` döndürür. `isAction(x)` bir eylem olup olmadığını sınar.

## Nasıl çalışır

`run()` her seferinde aynı adımlardan geçer: zaten meşgulse yok say, `can` denetle, gerekçe ya da onay iste (pencere
kodu ilk kullanımda yüklenir), `busy` işaretle, `fn` çağır, başarı ya da geri alma bildirimini göster ve `finally` içinde
`busy`'yi temizle. `busy` bir sinyal olduğundan bu eylemi gösteren her düğme dönen göstergesini gösterir ve ikinci tıklamayı reddeder.

## Örnek

```tsx
import { action, ActionButton } from "march/ui";

const removeUser = action("Delete", (user) => api.users.remove(user.id), {
  danger: true,
  confirm: (user) => `Delete ${user.name}?`,
  reason: 10,                                   // fn gets (user, reason)
  undo: (_res, user) => api.users.restore(user.id),
  can: "users.delete",
  key: "mod+backspace",
  success: "User deleted",
});

export const Row = (props) => (
  <li>
    {props.user.name}
    <ActionButton action={removeUser} args={[props.user]} />
  </li>
);
```

## Sık yapılan hatalar

- `reason` kullanıp `fn`'nin son bağımsız değişkenini yok saymak: gerekçe yalnız iletilir, sizin yerinize saklanmaz.
- İptalde `run()`'ın hata fırlatmasını beklemek. İptal `undefined` ile çözülür; yalnız `fn`'den gelen hatalar reddedilir.
- `ActionButton`'da `args` vermeyi unutmak: eylem argümansız çalışır.
- `can`'ı tek koruma saymak. Arayüzde gizler ve reddeder; sunucu da izni denetlemelidir.
