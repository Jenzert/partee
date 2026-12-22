import Foundation
import Capacitor
import StoreKit

// Kjøp av temapakkene med StoreKit 2. Pakkene er «Non-Consumable» i App Store Connect:
// de kjøpes én gang og følger Apple-ID-en. Webappen kaller products, owned, buy og restore.
@objc(ParteeStorePlugin)
public class ParteeStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ParteeStorePlugin"
    public let jsName = "ParteeStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "owned", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "buy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise)
    ]
    private var updates: Task<Void, Never>?

    override public func load() {
        guard #available(iOS 15.0, *) else { return }
        // Kjøp som blir godkjent senere (for eksempel «Spør før kjøp»), eller som ble avbrutt, kommer inn her.
        updates = Task.detached {
            for await result in Transaction.updates {
                if case .verified(let t) = result { await t.finish() }
            }
        }
    }

    deinit { updates?.cancel() }

    @objc func products(_ call: CAPPluginCall) {
        guard #available(iOS 15.0, *) else { return call.resolve(["products": []]) }
        let ids = call.getArray("ids", String.self) ?? []
        Task {
            do {
                let list = try await Product.products(for: ids)
                call.resolve(["products": list.map { ["id": $0.id, "price": $0.displayPrice, "title": $0.displayName] }])
            } catch {
                call.reject("Fikk ikke hentet produktene", nil, error)
            }
        }
    }

    @objc func owned(_ call: CAPPluginCall) {
        guard #available(iOS 15.0, *) else { return call.resolve(["ids": []]) }
        Task { call.resolve(["ids": await ParteeStorePlugin.ownedIds()]) }
    }

    @objc func buy(_ call: CAPPluginCall) {
        guard #available(iOS 15.0, *) else { return call.reject("Kjøp krever iOS 15 eller nyere") }
        guard let id = call.getString("id") else { return call.reject("Mangler produkt-ID") }
        Task {
            do {
                guard let product = try await Product.products(for: [id]).first else { return call.reject("Fant ikke produktet") }
                switch try await product.purchase() {
                case .success(let result):
                    guard case .verified(let t) = result else { return call.reject("Kjøpet kunne ikke bekreftes") }
                    await t.finish()
                    call.resolve(["ok": true])
                case .pending:
                    call.resolve(["ok": false, "pending": true])
                case .userCancelled:
                    call.resolve(["ok": false, "cancelled": true])
                @unknown default:
                    call.resolve(["ok": false])
                }
            } catch {
                call.reject("Kjøpet gikk ikke", nil, error)
            }
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        guard #available(iOS 15.0, *) else { return call.resolve(["ids": []]) }
        Task {
            do { try await AppStore.sync() } catch {
                return call.reject("Fikk ikke kontakt med App Store", nil, error)
            }
            call.resolve(["ids": await ParteeStorePlugin.ownedIds()])
        }
    }

    @available(iOS 15.0, *)
    private static func ownedIds() async -> [String] {
        var ids: [String] = []
        for await result in Transaction.currentEntitlements {
            if case .verified(let t) = result, t.revocationDate == nil { ids.append(t.productID) }
        }
        return ids
    }
}
