`bindCommandKeys()`, kayıtlı her komutun `shortcut` değerini gerçek bir klavye kısayoluna çevirir. Bir komutu
`shortcut: "mod+s"` ile kaydetmek yalnızca tuşu tanımlar (menüler ve araç ipuçları onu gösterir); onu dinleyip komutu
çalıştıran bu fonksiyondur. Uygulama kabuğunda bir kez çağır; sonradan kaydedilenler dahil her komut kendi tuşuna yanıt
verir.

## Ne zaman kullanılır

- Komutlarının kısayolu olan her uygulama: başlangıçta ya da kök bileşende bir kez çağır.
- Kısayolsuz komutlar için ya da tuşları `march/ui`'daki `key()` ile kendin bağlıyorsan gerekmez.

## Nasıl çalışır

Kayıt defterini kendi reaktif kökünde izler. `shortcut`'ı olan her komut için o tuş birleşimini `key()` (`ui/keys`)
üzerinden bağlar; özellikleri:

- tuş `command.run()` çalıştırır; başarısız komut tuş işleyicisine hata fırlatmaz;
- yalnız `command.enabled()` true iken etkindir (yani `when`, izin ve meşgul durumu geçerlidir: devre dışı Kaydet,
  Ctrl+S'e tepki vermez);
- bağlama komutun başlığı ve grubuyla (varsayılan grup "Commands", çevrilir) tanımlanır; kısayol yardım sayfası bunu listeler;
- komutlar eklenir, kaldırılır ya da değiştirilirse bağlamalar buna göre eklenir ya da kaldırılır.

Bilerek basittir: kapsam ve odağa dayalı bağlam yoktur. İki komut aynı birleşimi paylaşırsa en yeni kazanır
(`commands.conflicts()` bu çakışmaları listeler). Fonksiyon, izlemeyi durdurup tüm bağlamaları kaldıran `unbind` döndürür;
bir bileşenin içinde bileşen kapatılınca otomatik de çağrılır.

## Dönüş değeri

`() => void`: tüm bağlamaları kaldırmak için çağır.

## Örnek

```tsx
import { command } from "march/managers/command";
import { bindCommandKeys, CommandButton } from "march/managers/command/ui";

command({ id: "doc.save", title: "Save", shortcut: "mod+s", group: "File", run: () => saveDocument() });
command({ id: "doc.new", title: "New", shortcut: "mod+n", group: "File", run: () => newDocument() });

function App() {
  bindCommandKeys(); // Ctrl+S / Cmd+S and Ctrl+N / Cmd+N now work everywhere

  return <CommandButton command="doc.save" />; // its tooltip shows the same shortcut
}
```

## Sık yapılan hatalar

- Hiç çağırmamak: kısayollar menülerde ve araç ipuçlarında görünür ama tuşlara basmak bir şey yapmaz.
- Birden çok bileşende çağırmak: aynı birleşim birden fazla kez bağlanır. Bir kez çağır.
- Ekran başına farklı kısayollar beklemek: kapsam yoktur; geçerli olmadıkları yerde devre dışı kalsınlar diye komutlarda
  `when` kullan.
