import Foundation
import SwiftUI

struct Source: Decodable {
  let name: String
  let url: URL
  var safe: Bool {
    url.scheme == "https" && url.host != nil && url.user == nil && url.password == nil
  }
}

struct Chapter: Decodable, Identifiable {
  let id, title, body: String
  let sources: [Source]
  var link: URL { URL(string: "https://mandatecivic.org/#studies/chinatown/" + id)! }
}

struct Lesson: Decodable {
  let date, question, why, zh, tw: String
  let choices: [String]
  let answer: Int
}

struct Member: Decodable, Identifiable {
  let name, id, district, party: String
}

struct Roll: Decodable, Identifiable {
  let n: Int
  let date, bill, question, result, title: String
  let votes: [String: String]
  let url: URL
  var id: Int { n }
  var key: String { "2024-\(n)" }
  func matches(_ query: String) -> Bool {
    query.isEmpty
      || "\(title) \(question) \(bill) \(date) \(n)".localizedCaseInsensitiveContains(query)
  }
}

struct Edition: Decodable {
  let title, summary: String
  let chapters: [Chapter]
}

struct Release: Decodable {
  let id, author: String
  let edition: Edition
  let revision: Int
}

struct Records: Decodable {
  let members: [Member]
  let rolls: [Roll]
  let edition: Edition
  let prompts: [Lesson]
  static func load() throws -> Records {
    guard let file = Bundle.main.url(forResource: "Records", withExtension: "json") else {
      throw CocoaError(.fileNoSuchFile)
    }
    let records = try JSONDecoder().decode(Records.self, from: Data(contentsOf: file))
    guard records.prompts.count == records.edition.chapters.count,
      records.prompts.allSatisfy({ $0.choices.indices.contains($0.answer) }),
      records.rolls.count == 103, records.members.count == 9
    else { throw CocoaError(.fileReadCorruptFile) }
    return records
  }
}

@MainActor
final class Library: ObservableObject {
  let archive: Records
  @Published var edition: Edition
  @Published var status = "Offline edition"
  @Published var saved = Set(UserDefaults.standard.stringArray(forKey: "bookmarks") ?? [])
  @Published var finished = Set(UserDefaults.standard.stringArray(forKey: "completed") ?? [])
  init(records: Records) {
    archive = records
    edition = records.edition
  }

  func bookmark(_ id: String) {
    if saved.contains(id) { saved.remove(id) } else { saved.insert(id) }
    UserDefaults.standard.set(Array(saved), forKey: "bookmarks")
  }

  func complete(_ id: String) {
    finished.insert(id)
    UserDefaults.standard.set(Array(finished), forKey: "completed")
  }

  func refresh() async {
    let endpoint = URL(
      string: "https://mandate-civic.realjemeny246.chatgpt.site/api/mandate/study?id=chinatown")!
    do {
      let request = URLRequest(
        url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
      let (data, response) = try await URLSession.shared.data(for: request)
      guard (response as? HTTPURLResponse)?.statusCode == 200, data.count < 150_000 else {
        throw URLError(.badServerResponse)
      }
      let release = try JSONDecoder().decode(Release.self, from: data)
      guard release.author == "realJimJin", release.id == "chinatown",
        release.edition.chapters.map(\.id) == archive.edition.chapters.map(\.id),
        release.edition.chapters.allSatisfy({ !$0.sources.isEmpty && $0.sources.allSatisfy(\.safe) }
        )
      else { throw URLError(.cannotParseResponse) }
      edition = release.edition
      status = "Edition \(release.revision)"
    } catch {
      guard !Task.isCancelled else { return }
      edition = archive.edition
      status = "Offline edition"
    }
  }
}
