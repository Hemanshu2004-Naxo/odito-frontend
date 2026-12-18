import { describe, test, expect, vi, beforeEach } from "vitest"
import "@testing-library/jest-dom/vitest"
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import AuthorProfileForm, { fieldError } from "./AuthorProfileForm"
import apiService from "@/lib/apiService"

vi.mock("@/lib/apiService", () => ({
  default: {
    getAuthorProfile: vi.fn(), saveAuthorProfile: vi.fn(), uploadAuthorPhoto: vi.fn(), getAuthorSchemaFix: vi.fn(), setAuthorBox: vi.fn(),
  },
}))

const HASH = "a".repeat(64)
const respond = (data) => ({ success: true, data })
const author = (over = {}) => ({
  userId: 7, editable: true, displayName: "admin", profileHash: HASH, authorBox: false, photo: null,
  values: { display_name: "admin", bio: "", job_title: "", knows_about: [], same_as: [], works_for_site: false },
  ...over,
})
const profile = (over = {}) => ({ authors: [author()], topicSuggestions: ["Technical SEO", "Site speed"], siteName: "Naxonify", ...over })

function renderForm() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={qc}><AuthorProfileForm projectId="p1" taskId="task-1" /></QueryClientProvider>)
}

beforeEach(() => { vi.clearAllMocks(); window.localStorage.clear() })

describe("field rules", () => {
  test("names, bios and links", () => {
    expect(fieldError("display_name", "admin")).toMatch(/username or placeholder/)
    expect(fieldError("display_name", "Priya Sharma")).toBeNull()
    expect(fieldError("bio", "")).toBeNull()
    expect(fieldError("bio", "Too short bio.")).toMatch(/at least 6 words/)
    expect(fieldError("same_as", ["linkedin.com/in/x"])).toMatch(/full web address/)
    expect(fieldError("same_as", ["https://www.linkedin.com/in/x", ""])).toBeNull()
  })
})

describe("form", () => {
  test("every input has a visible label; loading shows a skeleton", async () => {
    apiService.getAuthorProfile.mockImplementation(() => new Promise((r) => setTimeout(() => r(respond(profile())), 400)))
    renderForm()
    expect(screen.queryByTestId("author-profile-loading")).not.toBeInTheDocument() // no loader for the first ~100ms
    expect(await screen.findByTestId("author-profile-loading")).toBeInTheDocument()
    for (const name of ["Real name", "Job title", "Short bio", "Topics they know well", "Profile link 1"]) expect(await screen.findByLabelText(name)).toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: "This author works for Naxonify" })).toBeInTheDocument()
  })

  test("blur-first: no error while typing in a fresh field; error on blur; cleared on focus", async () => {
    apiService.getAuthorProfile.mockResolvedValue(respond(profile()))
    renderForm()
    const bio = await screen.findByLabelText("Short bio")
    fireEvent.change(bio, { target: { value: "Short" } })
    expect(bio).not.toHaveAttribute("aria-invalid")
    fireEvent.blur(bio)
    expect(bio).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByRole("alert")).toHaveTextContent("at least 6 words")
    fireEvent.focus(bio)
    expect(bio).not.toHaveAttribute("aria-invalid")
  })

  test("Save is never disabled: with an invalid field it focuses that field and sends nothing", async () => {
    apiService.getAuthorProfile.mockResolvedValue(respond(profile()))
    renderForm()
    const save = await screen.findByRole("button", { name: "Save profile" })
    expect(save).toBeEnabled()
    fireEvent.click(save)
    const name = screen.getByLabelText("Real name")
    expect(name).toHaveAttribute("aria-invalid", "true")
    expect(document.activeElement).toBe(name)
    expect(apiService.saveAuthorProfile).not.toHaveBeenCalled()
  })

  test("only the changed fields are sent, with the hash the form was loaded with; topic examples are added only when picked", async () => {
    apiService.getAuthorProfile.mockResolvedValue(respond(profile()))
    apiService.saveAuthorProfile.mockResolvedValue(respond({ author: author({ profileHash: "b".repeat(64) }), changed: ["display_name"], previewStarted: true }))
    renderForm()
    fireEvent.change(await screen.findByLabelText("Real name"), { target: { value: "Priya Sharma" } })
    fireEvent.change(screen.getByLabelText("Short bio"), { target: { value: "Priya leads technical SEO audits for agency clients." } })
    fireEvent.click(within(screen.getByTestId("topic-examples")).getByRole("button", { name: "Add “Technical SEO”" }))
    fireEvent.change(screen.getByLabelText("Profile link 1"), { target: { value: "https://www.linkedin.com/in/priya" } })
    fireEvent.click(screen.getByRole("checkbox", { name: "This author works for Naxonify" }))
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }))
    await waitFor(() => expect(apiService.saveAuthorProfile).toHaveBeenCalled())
    expect(apiService.saveAuthorProfile).toHaveBeenCalledWith("task-1", {
      userId: 7, expectedHash: HASH,
      fields: { display_name: "Priya Sharma", bio: "Priya leads technical SEO audits for agency clients.", knows_about: ["Technical SEO"], same_as: ["https://www.linkedin.com/in/priya"], works_for_site: true },
    })
    expect(await screen.findByTestId("profile-saved")).toHaveTextContent("Odito is planning the fixes again")
    expect(window.localStorage.getItem("odito:author-profile-draft:p1:7")).toBeNull() // saved: no draft is kept
  })

  test("a field the server refuses shows its message on that field; a profile changed in WordPress offers a reload", async () => {
    apiService.getAuthorProfile.mockResolvedValue(respond(profile()))
    apiService.saveAuthorProfile.mockRejectedValueOnce(Object.assign(new Error("Some fields need a change."), { code: "INVALID_VALUE", fields: { job_title: "Keep the job title under 100 characters." } }))
    renderForm()
    fireEvent.change(await screen.findByLabelText("Real name"), { target: { value: "Priya Sharma" } })
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }))
    expect(await screen.findByText("Keep the job title under 100 characters.")).toBeInTheDocument()
    apiService.saveAuthorProfile.mockRejectedValueOnce(Object.assign(new Error("This author profile was changed in WordPress after you opened the form."), { code: "PROFILE_CHANGED" }))
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }))
    expect(await screen.findByRole("button", { name: "Reload profile" })).toBeInTheDocument()
    expect(screen.getByText("The profile was changed in WordPress")).toBeInTheDocument()
  })

  test("unsaved changes survive a reload of the page and can be discarded; a save clears them", async () => {
    apiService.getAuthorProfile.mockResolvedValue(respond(profile()))
    const first = renderForm()
    fireEvent.change(await screen.findByLabelText("Real name"), { target: { value: "Priya Sharma" } })
    await waitFor(() => expect(window.localStorage.getItem("odito:author-profile-draft:p1:7")).toContain("Priya Sharma"))
    first.unmount()
    renderForm()
    expect(await screen.findByLabelText("Real name")).toHaveValue("Priya Sharma")
    const note = screen.getByTestId("profile-draft-restored")
    expect(note).toHaveTextContent("Your unsaved changes from earlier are back.")
    fireEvent.click(within(note).getByRole("button", { name: "Discard changes" }))
    expect(screen.getByLabelText("Real name")).toHaveValue("admin")
    await waitFor(() => expect(window.localStorage.getItem("odito:author-profile-draft:p1:7")).toBeNull())
  })

  test("an unexpected error says what to do and offers its details for support", async () => {
    apiService.getAuthorProfile.mockResolvedValue(respond(profile()))
    apiService.saveAuthorProfile.mockRejectedValueOnce(Object.assign(new Error("Request failed with status code 500"), { status: 500 }))
    renderForm()
    fireEvent.change(await screen.findByLabelText("Real name"), { target: { value: "Priya Sharma" } })
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }))
    const alert = await screen.findByText("Odito could not finish this step")
    const box = alert.closest('[role="alert"]')
    expect(box).toHaveTextContent("Try again in a moment")
    expect(box).not.toHaveTextContent(/you entered|your fault/i)
    expect(within(box).getByRole("button", { name: "Copy error details" })).toBeInTheDocument()
  })

  test("photo upload sends the file with the user and hash; an author the account cannot edit is explained, not shown as a form", async () => {
    apiService.getAuthorProfile.mockResolvedValue(respond(profile({ authors: [author(), { userId: 9, editable: false, displayName: "Guest Writer" }] })))
    apiService.uploadAuthorPhoto.mockResolvedValue(respond({ author: author(), previewStarted: true }))
    const { container } = renderForm()
    await screen.findByRole("button", { name: "Upload photo" })
    const file = new File(["x"], "me.png", { type: "image/png" })
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } })
    await waitFor(() => expect(apiService.uploadAuthorPhoto).toHaveBeenCalledWith("task-1", { userId: 7, expectedHash: HASH, file }))
    expect(screen.getByTestId("author-not-editable")).toHaveTextContent("cannot edit Guest Writer's profile")
  })

  test("the author box can be turned off from the profile once it is on", async () => {
    apiService.getAuthorProfile.mockResolvedValue(respond(profile({ authors: [author({ authorBox: true })] })))
    apiService.setAuthorBox.mockResolvedValue(respond({ author: author({ authorBox: false }), previewStarted: true }))
    renderForm()
    const setting = await screen.findByTestId("author-box-setting")
    const sw = within(setting).getByRole("switch", { name: "Odito author box" })
    expect(sw).toHaveAttribute("aria-checked", "true")
    fireEvent.click(sw)
    await waitFor(() => expect(apiService.setAuthorBox).toHaveBeenCalledWith("task-1", { userId: 7, enabled: false }))
  })
})
