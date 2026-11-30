`shortcuts()`, uygulamanın **açıklamasıyla** kaydettiği klavye kısayollarının listesini döndürür; "Klavye kısayolları" yardım
penceresinde göstermeye hazırdır. Kısayollar `key(combo, handler, { description })` ile kaydedilir; bu fonksiyon öbür
yarıdır: onları, her biri için yazdırılabilir bir etiketle (Windows ve Linux'ta `Ctrl+K`, macOS'ta `⌘K`) geri okur.

## Ne zaman kullanılır

- Kullanıcının basabileceği her şeyi sıralayan bir yardım penceresi ya da `?` kopya kâğıdı: **shortcuts()**.
- Kısayol kaydetmek: `key("mod+k", open, { description: "Search" })`.
- Bir düğmenin yanında tek bir tuşu göstermek: `formatKey("mod+s")` ya da `labelWithKey("Save", "mod+s")`.
- Palette de görünen komutları listelemek: palet bu listeyi değil, `registerCommands`'ı okur.

## Nasıl çalışır

`key()` kayıtlı her kısayolu reaktif bir listede tutar (sahibi yok edilince ya da `key`'in döndürdüğü fonksiyonu
çağırınca da kaldırır). `shortcuts()` bu listeyi çağıranın reaktif kapsamında okur; yani onu kullanan bir etki, türetilmiş
değer ya da `<For each={shortcuts}>` **kısayol eklenince ya da kalkınca güncellenir**; açıkken kendi kısayollarını kaydeden
sayfa, açık kaldığı sürece onları pencerede gösterir.

Yalnız `description`'ı olan girdiler dahil edilir; açıklamasız kaydedilen kısayol çalışır ama listede görünmez. Her öğe
`{ combo, label, description, group }`'tur:

- `combo` — kaydettiğiniz metin (`"mod+k"`);
- `label` — aynı tuş bu platform için biçimlenmiş hali (macOS'ta `"⌘K"`, diğerlerinde `"Ctrl+K"`);
- `description` — metin; fonksiyon kaydettiyseniz şimdi çağrılır; çevrilmiş ya da duruma bağlı açıklama güncel olur;
- `group` — `group` seçeneği ya da `null`; listeyi bölümlemek için ("Gezinme", "Düzenleme").

Sıra, kayıt sırasıdır.

## Dönüş değeri

`ShortcutInfo` nesnelerinden oluşan dizi (her çağrıda yeni bir dizi).

## Örnek

```tsx
import { key, shortcuts } from "march/ui";
import { t } from "march/i18n";

// registered anywhere, for example in the app shell or in the page that owns the action
key("mod+k", () => openSearch(), { description: () => t`Search`, group: "Navigation" });
key("g", () => goHome(), { description: "Go to home", group: "Navigation" });
key("mod+s", () => save(), { description: "Save", group: "Editing" });

export function ShortcutHelp() {
  return <dl class="shortcut-help">
    <For each={shortcuts}>
      {(s) => <div>
        <dt><kbd>{s().label}</kbd></dt>
        <dd>{s().description}</dd>
      </div>}
    </For>
  </dl>;
}
```

## Sık yapılan hatalar

- `description`'ı unutmak: kısayol çalışır ama listede hiç görünmez.
- `shortcuts()`'u reaktif olmayan bir yerde (modül düzeyi) bir kez okumak: anlık görüntü hiç değişmez; JSX'te ya da bir
  etkide okuyun.
- Diziler (`"g u"`) ya da bilinmeyen adlı akorlar beklemek: `key` yalnız tek akor destekler.
- Aynı kombinasyonu iki kez kaydetmek: en yenisi çalışır (en yeniden başlanır) ama ikisi de listelenir.
