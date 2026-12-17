
import React, { useEffect, useMemo, useState } from "react";
import "./style.css";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const API = `${API_BASE}/api/students`;
const AUTH_API = `${API_BASE}/api/auth`;

function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [admin, setAdmin] = useState(localStorage.getItem("admin") || "Admin");
  const [activePage, setActivePage] = useState("dashboard");

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    rollNumber: "",
    email: "",
    course: "",
    semester: "",
    marks: "",
  });

  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  // Safely process JSON and non-JSON server responses.
  async function readResponse(response) {
    const text = await response.text();
    let data = {};

    if (text.trim()) {
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(
          `Invalid server response (HTTP ${response.status}). Please check backend logs.`
        );
      }
    }

    if (!response.ok) {
      throw new Error(
        data.message ||
        data.error ||
        `Request failed (HTTP ${response.status})`
      );
    }

    return data;
  }

  // Login
  async function login(event) {
    event.preventDefault();
    setMessage("");

    try {
      const response = await fetch(`${AUTH_API}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username,
          password: password,
        }),
      });

      const data = await readResponse(response);

      const receivedToken =
        data.token ||
        data.accessToken ||
        data.jwt ||
        data.data?.token;

      if (!receivedToken) {
        throw new Error(
          "Login response did not contain a token. Check the backend login response."
        );
      }

      const loggedInAs =
        data.username ||
        data.user?.username ||
        data.data?.username ||
        username ||
        "Admin";

      localStorage.setItem("token", receivedToken);
      localStorage.setItem("admin", loggedInAs);

      setToken(receivedToken);
      setAdmin(loggedInAs);
      setPassword("");
      setActivePage("dashboard");
      setMessage("");
    } catch (error) {
      setMessage(error.message || "Login failed.");
    }
  }

  // Logout
  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("admin");

    setToken("");
    setAdmin("Admin");
    setStudents([]);
    setActivePage("dashboard");
    setMessage("");
    setSearch("");
  }

  // Fetch students
  async function fetchStudents() {
    setLoading(true);

    try {
      const response = await fetch(API, {
        headers,
      });

      const data = await readResponse(response);

      const records = Array.isArray(data)
        ? data
        : data.students || data.data || [];

      if (!Array.isArray(records)) {
        throw new Error("Unexpected student records format.");
      }

      setStudents(records);
    } catch (error) {
      setMessage(`Student loading error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) {
      fetchStudents();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Search
  const filteredStudents = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return students;

    return students.filter((student) =>
      [
        student.name,
        student.rollNumber,
        student.email,
        student.course,
        student.semester,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [students, search]);

  // Dashboard data
  const courses = useMemo(
    () => [...new Set(students.map((s) => s.course).filter(Boolean))],
    [students]
  );

  const semesters = useMemo(
    () => [...new Set(students.map((s) => s.semester).filter(Boolean))],
    [students]
  );

  const courseCounts = courses.map((course) => ({
    name: course,
    count: students.filter((s) => s.course === course).length,
  }));

  const semesterCounts = semesters.map((semester) => ({
    name: semester,
    count: students.filter(
      (s) => String(s.semester) === String(semester)
    ).length,
  }));

  // Add student
  function openAddForm() {
    setEditingId(null);

    setFormData({
      name: "",
      rollNumber: "",
      email: "",
      course: "",
      semester: "",
      marks: "",
    });

    setShowForm(true);
    setMessage("");
  }

  // Edit student
  function openEditForm(student) {
    setEditingId(student._id || student.id);

    setFormData({
      name: student.name || "",
      rollNumber: student.rollNumber || "",
      email: student.email || "",
      course: student.course || "",
      semester: student.semester ?? "",
      marks: student.marks ?? "",
    });

    setShowForm(true);
    setMessage("");
  }

  // Save student
  async function saveStudent(event) {
    event.preventDefault();
    setMessage("");

    const isEditing = Boolean(editingId);

    try {
      const response = await fetch(
        isEditing ? `${API}/${editingId}` : API,
        {
          method: isEditing ? "PUT" : "POST",
          headers,
          body: JSON.stringify(formData),
        }
      );

      await readResponse(response);

      setShowForm(false);
      setEditingId(null);

      await fetchStudents();

      setMessage(
        isEditing
          ? "Student updated successfully."
          : "Student added successfully."
      );
    } catch (error) {
      setMessage(`Unable to save student: ${error.message}`);
    }
  }

  // Delete student
  async function deleteStudent(student) {
    const id = student._id || student.id;

    if (!id) {
      setMessage("Student ID is missing.");
      return;
    }

    if (!window.confirm(`Delete ${student.name || "this student"}?`)) {
      return;
    }

    try {
      const response = await fetch(`${API}/${id}`, {
        method: "DELETE",
        headers,
      });

      await readResponse(response);
      await fetchStudents();

      setMessage("Student deleted successfully.");
    } catch (error) {
      setMessage(`Unable to delete student: ${error.message}`);
    }
  }

  // Login page
  if (!token) {
    return (
      <div className="login-page">
        <form className="login-card" onSubmit={login}>
          <div className="login-logo">SMS</div>

          <h1>Kargil DCPD</h1>
          <p>Student Management System</p>

          <label>Username</label>

          <input
            type="text"
            placeholder="Enter username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />

          <label>Password</label>

          <input
            type="password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {message && <div className="alert error">{message}</div>}

          <button className="primary-btn full-width" type="submit">
            Login to Dashboard
          </button>
        </form>
      </div>
    );
  }

  // Main application
  return (
    <div className="app-layout">

      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">SMS</div>

          <div>
            <h2>Student Management</h2>
            <span>Kargil DCPD</span>
          </div>
        </div>

        <div className="nav-heading">MAIN MENU</div>

        <button
          type="button"
          className={`nav-button ${
            activePage === "dashboard" ? "active" : ""
          }`}
          onClick={() => {
            setActivePage("dashboard");
            setShowForm(false);
            setMessage("");
          }}
        >
          <span>▦</span>
          Dashboard
        </button>

        <button
          type="button"
          className={`nav-button ${
            activePage === "students" ? "active" : ""
          }`}
          onClick={() => {
            setActivePage("students");
            setShowForm(false);
            setMessage("");
          }}
        >
          <span>♙</span>
          Students
        </button>

        <div className="sidebar-bottom">

          <div className="admin-profile">
            <div className="avatar">
              {admin.charAt(0).toUpperCase()}
            </div>

            <div className="admin-info">
              <strong>{admin}</strong>
              <span>Administrator</span>
            </div>
          </div>

          <button
            type="button"
            className="logout-button"
            onClick={logout}
          >
            ↪ Logout
          </button>

        </div>
      </aside>

      <main className="main-area">

        <header className="topbar">
          <div>
            <span className="topbar-label">KARGIL DCPD</span>

            <h2>
              {activePage === "dashboard" ? "Dashboard" : "Students"}
            </h2>
          </div>

          <div className="topbar-user">
            Admin: {admin}
          </div>
        </header>

        <div className="page-content">

          {message && (
            <div className="alert">
              <span>{message}</span>

              <button
                type="button"
                onClick={() => setMessage("")}
              >
                ×
              </button>
            </div>
          )}

          {/* DASHBOARD PAGE */}

          {activePage === "dashboard" && (
            <section>

              <div className="page-heading">
                <div>
                  <h1>Student Management Dashboard</h1>
                  <p>
                    Welcome, {admin}. Here is your student overview.
                  </p>
                </div>

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={fetchStudents}
                >
                  ↻ Refresh
                </button>
              </div>

              <div className="stats-grid">

                <div className="stat-card">
                  <div className="stat-icon blue">♙</div>
                  <span>Total Students</span>
                  <strong>{students.length}</strong>
                  <small>Registered student records</small>
                </div>

                <div className="stat-card">
                  <div className="stat-icon purple">▤</div>
                  <span>Total Courses</span>
                  <strong>{courses.length}</strong>
                  <small>Different courses</small>
                </div>

                <div className="stat-card">
                  <div className="stat-icon orange">▦</div>
                  <span>Total Semesters</span>
                  <strong>{semesters.length}</strong>
                  <small>Semesters represented</small>
                </div>

              </div>

              <div className="analytics-grid">

                <div className="panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Course Distribution</h3>
                      <p>Students registered in each course</p>
                    </div>
                  </div>

                  {courseCounts.length === 0 ? (
                    <p className="empty-state">
                      No course records available.
                    </p>
                  ) : (
                    courseCounts.map((item) => (
                      <div className="bar-item" key={item.name}>
                        <div className="bar-label">
                          <span>{item.name}</span>
                          <strong>{item.count}</strong>
                        </div>

                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{
                              width: `${
                                students.length
                                  ? (item.count / students.length) * 100
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Semester Distribution</h3>
                      <p>Students by semester</p>
                    </div>
                  </div>

                  {semesterCounts.length === 0 ? (
                    <p className="empty-state">
                      No semester records available.
                    </p>
                  ) : (
                    semesterCounts.map((item) => (
                      <div
                        className="bar-item"
                        key={String(item.name)}
                      >
                        <div className="bar-label">
                          <span>Semester {item.name}</span>
                          <strong>{item.count}</strong>
                        </div>

                        <div className="bar-track">
                          <div
                            className="bar-fill semester-fill"
                            style={{
                              width: `${
                                students.length
                                  ? (item.count / students.length) * 100
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>

              </div>

              <div className="panel recent-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Recent Student Records</h3>
                    <p>Quick view of registered students</p>
                  </div>

                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setActivePage("students")}
                  >
                    View all students →
                  </button>
                </div>

                <StudentTable
                  students={students.slice(0, 5)}
                  onEdit={openEditForm}
                  onDelete={deleteStudent}
                  compact
                />
              </div>

            </section>
          )}

          {/* STUDENTS PAGE */}

          {activePage === "students" && (
            <section>

              <div className="page-heading">
                <div>
                  <h1>Student Records</h1>
                  <p>
                    Manage student information for Kargil DCPD.
                  </p>
                </div>

                <button
                  type="button"
                  className="primary-btn"
                  onClick={openAddForm}
                >
                  + Add Student
                </button>
              </div>

              <div className="panel">

                <div className="student-toolbar">
                  <div>
                    <h3>All Students</h3>
                    <p>{students.length} student records</p>
                  </div>

                  <input
                    className="search-input"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search students..."
                  />
                </div>

                {loading ? (
                  <p className="empty-state">Loading students...</p>
                ) : (
                  <StudentTable
                    students={filteredStudents}
                    onEdit={openEditForm}
                    onDelete={deleteStudent}
                  />
                )}

              </div>

            </section>
          )}

        </div>

        <footer className="footer">
          Student Management System
          <span>•</span>
          Kargil DCPD
        </footer>

      </main>

      {/* ADD / EDIT STUDENT FORM */}

      {showForm && (
        <div className="modal-backdrop">

          <form
            className="student-form"
            onSubmit={saveStudent}
          >

            <div className="form-heading">
              <div>
                <h2>
                  {editingId ? "Edit Student" : "Add New Student"}
                </h2>

                <p>Enter student details below.</p>
              </div>

              <button
                type="button"
                className="close-button"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            <label>Student Name</label>

            <input
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              required
            />

            <label>Student ID (Roll Number)</label>

            <input
              value={formData.rollNumber}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  rollNumber: e.target.value,
                })
              }
              required
            />

            <label>Email</label>

            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) =>
                setFormData({ ...formData, email: e.target.value })
              }
            />

            <label>Course</label>

            <input
              value={formData.course}
              onChange={(e) =>
                setFormData({ ...formData, course: e.target.value })
              }
              required
            />

            <label>Semester</label>

            <input
              type="number"
              min="1"
              value={formData.semester}
              onChange={(e) =>
                setFormData({ ...formData, semester: e.target.value })
              }
              required
            />

            <label>Marks (0–100)</label>

            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={formData.marks}
              onChange={(e) =>
                setFormData({ ...formData, marks: e.target.value })
              }
              required
            />

            <div className="form-actions">

              <button
                type="button"
                className="secondary-btn"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary-btn"
              >
                {editingId ? "Update Student" : "Save Student"}
              </button>

            </div>

          </form>

        </div>
      )}

    </div>
  );
}

// STUDENT TABLE

function StudentTable({
  students,
  onEdit,
  onDelete,
  compact = false,
}) {
  if (!students.length) {
    return (
      <p className="empty-state">
        No student records found.
      </p>
    );
  }

  return (
    <div className="table-wrap">

      <table>

        <thead>
          <tr>
            <th>Roll No.</th>
            <th>Student Name</th>
            <th>Course</th>
            <th>Email</th>
            <th>Semester</th>
            <th>Marks</th>
            {!compact && <th>Actions</th>}
          </tr>
        </thead>

        <tbody>
          {students.map((student) => (
            <tr
              key={
                student._id ||
                student.id ||
                student.rollNumber
              }
            >
              <td className="roll-cell">
                {student.rollNumber}
              </td>

              <td className="name-cell">
                {student.name}
              </td>

              <td>{student.course}</td>

              <td>{student.email}</td>

              <td>
                <span className="semester-tag">
                  {student.semester}
                </span>
              </td>

              <td>{student.marks ?? "—"}</td>

              {!compact && (
                <td>
                  <div className="action-buttons">

                    <button
                      type="button"
                      className="edit-btn"
                      onClick={() => onEdit(student)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="delete-btn"
                      onClick={() => onDelete(student)}
                    >
                      Delete
                    </button>

                  </div>
                </td>
              )}

            </tr>
          ))}
        </tbody>

      </table>

    </div>
  );
}

export default App;
