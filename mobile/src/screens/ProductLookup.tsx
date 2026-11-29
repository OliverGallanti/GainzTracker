import { useRef, useState } from 'react'
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera'
import { formatMacro } from '@gainz/shared/macros'
import type { Product } from '@gainz/shared/types'
import { api } from '../api'
import { useIsOnline } from '../offline'
import { colors } from '../theme'
import { ScanBarcode, Search } from '../icons'
import { Text, Button, Card, ErrorText, Field, Muted, animateLayout, styles as ui } from '../ui'
import type { Strings } from '@gainz/shared/i18n'
import { useT } from '../i18n'

const BARCODE = /^\d{8,14}$/

// The "Search food database" page of Log food: Open Food Facts by name (fruit,
// bread, anything without a barcode at hand), or by barcode, scanned or typed. Server routes
// /api/products/search and /api/products/:barcode.
// Searches on the button, not per keystroke: OFF is a free service. Needs a connection, since the
// product data lives on the server, not the phone.
export default function ProductLookup({ onFound }: { onFound: (product: Product) => void }) {
  const t = useT()
  const online = useIsOnline()
  const [scanning, setScanning] = useState(false)
  const [code, setCode] = useState('')
  const [looking, setLooking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Product[] | null>(null)

  const search = async () => {
    setError(null)
    setLooking(true)
    try {
      const found = await api<Product[]>(`/api/products/search?q=${encodeURIComponent(query.trim())}`)
      animateLayout()
      setResults(found)
    } catch {
      setError(t.lookup.unreachable)
    } finally {
      setLooking(false)
    }
  }

  const choose = (product: Product) => {
    setResults(null)
    onFound(product)
  }

  const lookup = async (barcode: string) => {
    setError(null)
    if (!BARCODE.test(barcode)) return setError(t.lookup.barcodeDigits)
    setLooking(true)
    try {
      const product = await api<Product | null>(`/api/products/${barcode}`)
      if (product) onFound(product)
      else setError(t.lookup.notFound)
    } catch {
      setError(t.lookup.unreachable)
    } finally {
      setLooking(false)
    }
  }

  return (
    <>
      {!online && <ErrorText>{t.phone.needsConnection}</ErrorText>}
      {error && <ErrorText>{error}</ErrorText>}

      <Card title={t.lookup.byName}>
        <View style={[ui.row, { alignItems: 'flex-end' }]}>
          <Field
            label={t.phone.foodName}
            value={query}
            onChange={setQuery}
            placeholder={t.phone.foodNamePlaceholder}
            returnKeyType="search"
            onSubmitEditing={() => query.trim().length >= 2 && void search()}
          />
          <Button
            label={looking ? t.lookup.searching : t.lookup.search}
            icon={Search}
            variant="secondary"
            onPress={() => void search()}
            disabled={!online || looking || query.trim().length < 2}
          />
        </View>
        {results && (
          <View>
            {results.map((product) => (
              <Pressable
                key={product.barcode}
                onPress={() => choose(product)}
                accessibilityRole="button"
                accessibilityLabel={`${product.name}${product.brand ? `, ${product.brand}` : ''}, ${summary(product, t)}`}
                style={({ pressed }) => [styles.result, pressed && ui.dim]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={ui.text} numberOfLines={1}>
                    {product.name}
                  </Text>
                  {product.brand && <Muted>{product.brand}</Muted>}
                </View>
                <Muted>{summary(product, t)}</Muted>
              </Pressable>
            ))}
            {results.length === 0 && <Muted>{t.lookup.nothing}</Muted>}
          </View>
        )}
        <Muted>{t.lookup.source}</Muted>
      </Card>

      <Card title={t.lookup.barcode}>
        <Button label={t.lookup.scan} icon={ScanBarcode} onPress={() => setScanning(true)} disabled={!online || looking} />
        <View style={[ui.row, { alignItems: 'flex-end' }]}>
          <Field label={t.phone.typeNumber} value={code} onChange={(v) => setCode(v.replace(/\D/g, ''))} keyboardType="number-pad" />
          <Button label={looking ? t.phone.lookingUp : t.lookup.lookUp} variant="secondary" onPress={() => void lookup(code)} disabled={!online || looking || code === ''} />
        </View>
      </Card>

      <Modal visible={scanning} animationType="slide" onRequestClose={() => setScanning(false)}>
        <Scanner
          onScanned={(barcode) => {
            setScanning(false)
            setCode(barcode)
            void lookup(barcode)
          }}
          onClose={() => setScanning(false)}
        />
      </Modal>
    </>
  )
}

function Scanner({ onScanned, onClose }: { onScanned: (barcode: string) => void; onClose: () => void }) {
  const t = useT()
  const [permission, requestPermission] = useCameraPermissions()
  // The camera reports the same barcode on every frame it sees it; take the first.
  const done = useRef(false)
  const insets = useSafeAreaInsets() // keeps Cancel above the phone's navigation bar

  const handleScan = ({ data }: BarcodeScanningResult) => {
    if (done.current) return
    done.current = true
    onScanned(data)
  }

  if (!permission) return <View style={styles.full} />

  if (!permission.granted) {
    return (
      <View style={[styles.full, styles.center]}>
        <Text style={[ui.text, styles.message]}>{t.phone.cameraWhy}</Text>
        {permission.canAskAgain ? (
          <Button label={t.phone.allowCamera} onPress={() => void requestPermission()} />
        ) : (
          <Button label={t.phone.openSettings} onPress={() => void Linking.openSettings()} />
        )}
        <Button label={t.common.cancel} variant="secondary" onPress={onClose} />
      </View>
    )
  }

  return (
    <View style={styles.full}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={handleScan}
      />
      <View style={[styles.footer, { bottom: insets.bottom + 16 }]}>
        <Text style={[ui.text, styles.message]}>{t.phone.pointCamera}</Text>
        <Button label={t.common.cancel} variant="secondary" onPress={onClose} />
      </View>
    </View>
  )
}

// Per 100 g, as OFF lists them.
const summary = (product: Product, t: Strings) =>
  [`${product.per100g.calories} ${t.units.cal}`, formatMacro(product.per100g.proteinG, t.macros.gP)].filter(Boolean).join(' · ') + ' /100 g'

const styles = StyleSheet.create({
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  full: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: colors.main },
  message: { textAlign: 'center' },
  footer: { position: 'absolute', left: 16, right: 16, gap: 12, padding: 16, borderRadius: 16, backgroundColor: 'rgba(3, 22, 31, 0.85)' },
})
