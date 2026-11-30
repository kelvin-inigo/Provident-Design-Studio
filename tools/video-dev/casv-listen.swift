// casv-listen: hears a voiceover on this Mac and prints each word with its start and end, in the
// file's own seconds. macOS's own SpeechAnalyzer (macOS 26+), on device: nothing is sent anywhere
// and no permission is asked. The first run may fetch Apple's speech model for the language.
//   casv-listen <audio file> [locale, default en-US]  ->  {"words":[{"w":"500","t":0.06,"e":0.36},…]}
import Foundation
import Speech
import AVFoundation

@main struct Listen {
  static func main() async {
    let args = CommandLine.arguments
    guard args.count > 1 else { print("{\"error\":\"no file\"}"); exit(2) }
    do {
      let want = Locale(identifier: args.count > 2 ? args[2] : "en-US")
      guard let loc = await SpeechTranscriber.supportedLocale(equivalentTo: want) else { print("{\"error\":\"this Mac cannot hear that language\"}"); exit(3) }
      let tr = SpeechTranscriber(locale: loc, transcriptionOptions: [], reportingOptions: [], attributeOptions: [.audioTimeRange])
      if let req = try await AssetInventory.assetInstallationRequest(supporting: [tr]) { try await req.downloadAndInstall() }
      let file = try AVAudioFile(forReading: URL(fileURLWithPath: args[1]))
      let an = SpeechAnalyzer(modules: [tr])
      var words: [[String: Any]] = []
      let reader = Task {
        for try await r in tr.results {
          for run in r.text.runs {
            guard let tm = run.audioTimeRange else { continue }
            let w = String(r.text[run.range].characters).trimmingCharacters(in: .whitespacesAndNewlines)
            if !w.isEmpty { words.append(["w": w, "t": (tm.start.seconds * 100).rounded() / 100, "e": (tm.end.seconds * 100).rounded() / 100]) }
          }
        }
      }
      if let last = try await an.analyzeSequence(from: file) { try await an.finalizeAndFinish(through: last) } else { await an.cancelAndFinishNow() }
      try await reader.value
      print(String(data: try JSONSerialization.data(withJSONObject: ["words": words]), encoding: .utf8)!)
    } catch {
      print(String(data: try! JSONSerialization.data(withJSONObject: ["error": error.localizedDescription]), encoding: .utf8)!); exit(1)
    }
  }
}
