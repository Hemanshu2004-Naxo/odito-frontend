import { expect, test, vi } from "vitest"
vi.mock("@/lib/apiService", () => ({ default: { post: vi.fn().mockResolvedValue({}), get: vi.fn() } }))
import apiService from "@/lib/apiService"
import agentService from "./agentService"

test("the owner's service name is really sent to the server", () => {
  const body = { urls: ["https://any.test/a/"], services: { "https://any.test/a/": "Software Development" } }
  agentService.previewSchemaTypes("p1", "c1", body)
  expect(apiService.post).toHaveBeenCalledWith(expect.stringContaining("/schema-type-checks/c1/preview"), body)
})
