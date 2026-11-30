`configureCommands`, komut kayıt defterinin genel seçeneklerini ayarlar. Bugün tek seçenek var: tanımladığınız komutların
komut paletinde de listelenip listelenmeyeceği. Açılışta, herhangi bir komut kaydetmeden önce bir kez çağırın.

## Parametreler

`configureCommands(config: Partial<CommandConfig>)`:

- `palette` (`boolean`, varsayılan `true`): komutları `<CommandPalette>`'te (Ctrl/Cmd+K arama kutusu) listeler. `false`
  ile kayıt defteri palete hiç bağlanmaz; komutun kendi `palette` alanı ne derse desin hiçbiri orada görünmez. Tek bir
  komutu gizlemek için onun `palette: false` alanını kullanın.

## Nasıl çalışır

`commandManager.configure`'ı çağırır; seçeneği birleştirir ve canlı kayıt defterini kapatır. Kapatma çalışan komutları
iptal eder ve **kayıtlı tüm komutları düşürür**; sonraki `command()` yeni seçenekle taze bir kayıt defteri başlatır. Bu
yüzden önce kaydedip sonra yapılandırmak komutları kaybettirir.

## Örnek

```ts
import { configureCommands, command } from "march/managers";

// An app that has its own search UI and does not want the built-in palette to list commands
configureCommands({ palette: false });

command({
  id: "report.export",
  title: "Raporu dışa aktar",
  group: "Raporlar",
  run: async () => { /* … */ },
});
```

## Sık yapılan hatalar

- Kayıttan sonra yapılandırmak: her komut düşer.
- Tek bir komutu gizlemek için kullanmak; o komutun `palette: false` alanını kullanın.
