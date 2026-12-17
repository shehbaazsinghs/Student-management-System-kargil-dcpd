import test from "node:test";
import assert from "node:assert/strict";
import Student from "../src/models/Student.js";

const validStudent = {
  name: "Aarav Sharma",
  rollNumber: "KARGIL-001",
  email: "aarav@example.com",
  course: "Computer Science",
  semester: 2,
  marks: 85
};

test("accepts a student record with valid required fields and marks", async () => {
  const student = new Student(validStudent);
  await assert.doesNotReject(student.validate());
});

test("requires marks for a new student record", async () => {
  const student = new Student({ ...validStudent, marks: undefined });
  await assert.rejects(student.validate(), (error) => {
    return error.name === "ValidationError" && Boolean(error.errors.marks);
  });
});

test("rejects marks below 0 or above 100", async (t) => {
  for (const marks of [-1, 100.01]) {
    await t.test(`rejects marks=${marks}`, async () => {
      const student = new Student({ ...validStudent, marks });
      await assert.rejects(student.validate(), (error) => {
        return error.name === "ValidationError" && Boolean(error.errors.marks);
      });
    });
  }
});
