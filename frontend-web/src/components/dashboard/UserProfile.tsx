import { useState, useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useBatches, useDepartments } from '@/hooks/useReferenceData';
import { apiClient, getApiErrorMessage } from '@/lib/apiClient';
import { hasDevFeatureAccess } from '@/lib/devAccess';

export default function UserProfile() {
  const user = JSON.parse(localStorage.getItem('cira_user') || '{}');
  if (user.role === 'FACULTY' || user.role === 'ADMIN') return <FacultyReadOnlyProfile initialUser={user} />;
  return <LegacyUserProfile />;
}

function FacultyReadOnlyProfile({ initialUser }: { initialUser: Record<string, any> }) {
  const [user, setUser] = useState(initialUser);
  const [changing, setChanging] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [assignedClasses, setAssignedClasses] = useState<{
    departments: Array<{ id: string; name: string; batch?: { name: string } }>;
    sections: Array<{ id: string; name: string; department?: { name: string; batch?: { name: string } } }>;
  }>({ departments: [], sections: [] });
  const [loadingClasses, setLoadingClasses] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient.fetch('/api/v1/auth/me').then((response) => response.json()).then((body) => {
      if (!active || !body?.data?.user) return;
      setUser(body.data.user);
      localStorage.setItem('cira_user', JSON.stringify(body.data.user));
    }).catch((cause) => {
      if (active) setError(getApiErrorMessage(cause, 'Profile details could not be loaded.'));
    });

    if (user.role === 'FACULTY') {
      setLoadingClasses(true);
      apiClient.fetch('/api/v1/faculty/departments')
        .then((res) => res.json())
        .then((body) => {
          if (!active || !body?.data) return;
          setAssignedClasses({
            departments: body.data.departments || [],
            sections: body.data.sections || []
          });
        })
        .catch(console.error)
        .finally(() => {
          if (active) setLoadingClasses(false);
        });
    }

    return () => { active = false; };
  }, [user.role]);

  const validateNewPassword = () => {
    if (newPassword.length < 8) return 'Password must be at least 8 characters long.';
    if (!/[A-Z]/.test(newPassword)) return 'Password must contain an uppercase letter.';
    if (!/[0-9]/.test(newPassword)) return 'Password must contain a number.';
    if (newPassword !== confirmPassword) return 'New password and confirmation do not match.';
    return '';
  };

  const submitPasswordChange = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(''); setSuccess('');
    if (!currentPassword) { setError('Enter your current password.'); return; }
    const validationError = validateNewPassword();
    if (validationError) { setError(validationError); return; }
    setLoading(true);
    try {
      await apiClient.fetch('/api/v1/faculty/profile', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setChanging(false);
      setSuccess('Password changed successfully.');
    } catch (cause) {
      setError(getApiErrorMessage(cause, 'Password could not be changed.'));
    } finally { setLoading(false); }
  };

  const fields = [
    ['Full Name', user.name], ['Email Address', user.email], ['Personal Email', user.personalEmail], ['Phone Number', user.phone],
    ['Department', user.role === 'ADMIN' ? 'All Departments (Global Administrative Scope)' : (user.department?.name || user.departmentName)],
    ['Designation', user.role === 'ADMIN' ? 'System Administrator' : (user.designation || user.subject)],
    ['Employee ID', user.employeeId], ['Role', user.role], ['Approval Status', user.approvalStatus],
  ].filter(([, value]) => value);

  return <section className="w-full max-w-2xl rounded-xl border border-border-soft bg-white p-4 shadow-sm sm:p-8 dark:border-gray-800 dark:bg-[#1A1A1A]">
    <h2 className="mb-6 font-serif text-2xl font-bold text-ink dark:text-cream">My Profile</h2>
    {success && <p role="status" className="mb-4 rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/40 p-3 text-sm text-green-700 dark:text-green-300">{success}</p>}
    {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
    <dl className="space-y-4">{fields.map(([label, value]) => <div key={label}>
      <dt className="text-sm font-semibold text-gray-body dark:text-gray-400">{label}</dt>
      <dd className="mt-1 rounded-lg border border-border-soft bg-cream/40 px-4 py-2.5 text-ink dark:border-gray-700 dark:bg-gray-800 dark:text-cream">{String(value)}</dd>
    </div>)}</dl>

    {/* Assigned Classes Section (Faculty only, read-only) */}
    {user.role === 'FACULTY' && (
      <div className="mt-8 pt-6 border-t border-border-soft dark:border-gray-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-serif text-lg font-bold text-ink dark:text-cream">Assigned Classes & Sections</h3>
          <span className="text-xs text-gray-body dark:text-gray-400">Assigned by Admin</span>
        </div>
        <p className="text-xs text-gray-body dark:text-neutral-400 mb-3">
          Classes and teaching sections are assigned by the administrator.
        </p>

        {loadingClasses ? (
          <div className="p-4 rounded-lg border border-border-soft bg-cream/20 text-xs text-gray-body dark:border-gray-800 dark:bg-neutral-800/50">
            Loading assigned classes...
          </div>
        ) : assignedClasses.departments.length === 0 && assignedClasses.sections.length === 0 ? (
          <div className="p-4 rounded-lg border border-dashed border-border-soft bg-cream/20 dark:border-gray-700 dark:bg-neutral-800/40 text-center">
            <p className="text-sm text-gray-body dark:text-neutral-400">No classes assigned yet.</p>
            <p className="text-xs text-gray-body/70 dark:text-neutral-500 mt-1">Classes are assigned by the administrator.</p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {assignedClasses.departments.map(dept => (
              <span
                key={dept.id}
                className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-maroon/10 text-maroon dark:bg-rose-500/20 dark:text-rose-300 border border-maroon/20 dark:border-rose-500/30"
              >
                {dept.batch?.name ? `${dept.batch.name} · ` : ''}{dept.name} (All Sections)
              </span>
            ))}
            {assignedClasses.sections.map(sec => (
              <span
                key={sec.id}
                className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium bg-cream/80 dark:bg-neutral-800 text-ink dark:text-neutral-200 border border-border-soft dark:border-neutral-700"
              >
                {sec.department?.batch?.name ? `${sec.department.batch.name} · ` : ''}
                {sec.department?.name ? `${sec.department.name} — ` : ''}
                Section {sec.name}
              </span>
            ))}
          </div>
        )}
      </div>
    )}

    {!changing ? <button type="button" onClick={() => { setError(''); setSuccess(''); setChanging(true); }} className="mt-6 rounded-full bg-maroon px-6 py-2.5 text-sm font-bold text-white hover:bg-maroon-deep">Change Password</button> :
      <form onSubmit={submitPasswordChange} className="mt-6 space-y-4" noValidate>
        <h3 className="font-serif text-lg font-bold text-ink dark:text-cream">Change Password</h3>
        {([['Current Password', currentPassword, setCurrentPassword], ['New Password', newPassword, setNewPassword], ['Confirm New Password', confirmPassword, setConfirmPassword]] as const).map(([label, value, setter]) => <label key={label} className="block text-sm font-semibold text-gray-body dark:text-gray-400">{label}
          <input type="password" autoComplete={label === 'Current Password' ? 'current-password' : 'new-password'} value={value} onChange={(event) => setter(event.target.value)} className="mt-1 w-full rounded-lg border border-border-soft bg-white px-4 py-2 text-ink focus:border-maroon focus:outline-none dark:border-gray-700 dark:bg-[#222] dark:text-cream" />
        </label>)}
        <p className="text-xs text-gray-body">Use at least 8 characters, including an uppercase letter and a number.</p>
        <div className="flex gap-3"><button type="submit" disabled={loading} className="rounded-full bg-maroon px-6 py-2.5 text-sm font-bold text-white disabled:opacity-50">{loading ? 'Changing…' : 'Update Password'}</button>
          <button type="button" disabled={loading} onClick={() => { setChanging(false); setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setError(''); }} className="rounded-full border border-border-soft px-6 py-2.5 text-sm font-bold text-ink dark:border-gray-700 dark:text-cream">Cancel</button></div>
      </form>}
  </section>;
}

function LegacyUserProfile() {
  const user = JSON.parse(localStorage.getItem('cira_user') || '{}');
  const role = user.role || 'STUDENT';

  const [userEmail, setUserEmail] = useState<string>(user.email || '');
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user.name || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [rollNumber, setRollNumber] = useState(user.rollNumber || '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const canEditProfile = hasDevFeatureAccess(userEmail);
  const effectiveIsEditing = canEditProfile && isEditing;

  // Student class details
  const [enrollBatchId, setEnrollBatchId] = useState(user.department?.batchId || user.department?.batch?.id || '');
  const [enrollDeptId, setEnrollDeptId] = useState(user.departmentId || user.department?.id || '');
  const [enrollSectionId, setEnrollSectionId] = useState(user.sectionId || user.section?.id || '');

  // Cascading reference data
  const { batches } = useBatches();
  const { departments: deptsByBatch } = useDepartments(enrollBatchId, { enabled: !!enrollBatchId });

  // Always fetch fresh profile details on mount from database
  useEffect(() => {
    let isMounted = true;
    apiClient.fetch('/api/v1/auth/me')
      .then(res => res.json())
      .then(data => {
        if (!isMounted || !data?.data?.user) return;
        const u = data.data.user;
        localStorage.setItem('cira_user', JSON.stringify(u));
        setUserEmail(u.email || '');
        setName(u.name || '');
        setPhone(u.phone || '');
        if (u.rollNumber) setRollNumber(u.rollNumber);
        const batchId = u.department?.batchId || u.department?.batch?.id || '';
        if (batchId) setEnrollBatchId(batchId);
        if (u.departmentId || u.department?.id) setEnrollDeptId(u.departmentId || u.department?.id);
        if (u.sectionId || u.section?.id) setEnrollSectionId(u.sectionId || u.section?.id);
      })
      .catch(console.error);

    return () => { isMounted = false; };
  }, []);

  const handleSave = async () => {
    if (!canEditProfile) return;
    setLoading(true);
    setError('');
    
    try {
      if (role === 'STUDENT') {
        const payload: any = {
          departmentId: enrollDeptId || undefined,
          sectionId: enrollSectionId === 'all' ? undefined : (enrollSectionId || undefined)
        };
        
        if (password) {
          if (password.length < 8) {
            setError('Password must be at least 8 characters long.');
            setLoading(false);
            return;
          }
          payload.password = password;
        }
        
        const res = await apiClient.fetch('/api/v1/student/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        
        if (res.ok) {
          const resData = await res.json();
          // update local user
          const updatedUser = { ...user, ...resData.data };
          localStorage.setItem('cira_user', JSON.stringify(updatedUser));
          setEnrollBatchId(updatedUser.department?.batchId || updatedUser.department?.batch?.id || enrollBatchId);
          setEnrollDeptId(updatedUser.departmentId || enrollDeptId);
          setEnrollSectionId(updatedUser.sectionId || enrollSectionId);
          setPassword('');
          window.dispatchEvent(new Event('cira_user_updated'));
          setSuccess('Profile updated successfully!');
          setIsEditing(false);
        } else {
          const errData = await res.json();
          setError(errData.details ? `${errData.error}: ${errData.details}` : (errData.error || 'Failed to update profile'));
        }
      } else {
        const updatedUser = { ...user, name, phone };
        localStorage.setItem('cira_user', JSON.stringify(updatedUser));
        window.dispatchEvent(new Event('cira_user_updated'));
        setSuccess('Profile updated successfully!');
        setIsEditing(false);
      }
    } catch (err: any) {
      setError(getApiErrorMessage(err, 'An error occurred while saving.'));
    } finally {
      setLoading(false);
      setTimeout(() => setSuccess(''), 3000);
    }
  };

  // Departments in the selected batch
  const availableDepts = deptsByBatch;
  const selectedDept = deptsByBatch.find(d => d.id === enrollDeptId);
  const availableSections = selectedDept?.sections || [];

  return (
    <div className="w-full max-w-2xl bg-white dark:bg-[#18181B] rounded-xl border border-border-soft dark:border-neutral-800 p-4 sm:p-8 shadow-sm transition-colors duration-200">
      <h2 className="text-2xl font-serif font-bold text-ink dark:text-neutral-100 mb-6">User Profile</h2>

      {success && (
        <div className="bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 p-3 rounded-lg mb-4 text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {success}
        </div>
      )}
      {error && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 p-3 rounded-lg mb-4 text-sm font-semibold">
          {error}
        </div>
      )}

      <div className="space-y-6 text-ink dark:text-neutral-100">
        {/* Full Name */}
        <div>
          <label className="block text-sm font-semibold text-gray-body dark:text-neutral-400 mb-1.5">Full Name</label>
          <input
            type="text"
            disabled={role === 'STUDENT' ? true : !effectiveIsEditing}
            readOnly={role === 'STUDENT'}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`w-full px-4 py-2 border rounded-lg transition-colors ${
              role === 'STUDENT'
                ? 'bg-cream/40 dark:bg-neutral-800/60 border-border-soft dark:border-neutral-700 text-gray-body dark:text-neutral-400 cursor-not-allowed font-medium'
                : 'bg-white dark:bg-[#242429] border-border-soft dark:border-neutral-700 text-ink dark:text-neutral-100 focus:outline-none focus:border-maroon focus:ring-1 focus:ring-maroon disabled:opacity-75 disabled:cursor-not-allowed'
            }`}
          />
          {role === 'STUDENT' && (
            <p className="text-xs text-gray-body/70 dark:text-neutral-500 mt-1">Official record — contact Admin to modify.</p>
          )}
        </div>

        {/* Email (read-only) */}
        <div>
          <label className="block text-sm font-semibold text-gray-body dark:text-neutral-400 mb-1.5">Email Address</label>
          <input
            type="email"
            disabled
            readOnly
            value={user.email || ''}
            className="w-full px-4 py-2 bg-cream/40 dark:bg-neutral-800/60 border border-border-soft dark:border-neutral-700 rounded-lg text-gray-body dark:text-neutral-400 cursor-not-allowed font-medium"
          />
          <p className="text-xs text-gray-body/70 dark:text-neutral-500 mt-1">Official record — email address cannot be changed.</p>
        </div>

        {/* Phone */}
        <div>
          <label className="block text-sm font-semibold text-gray-body dark:text-neutral-400 mb-1.5">Phone Number</label>
          <input
            type="text"
            disabled={role === 'STUDENT' ? true : !effectiveIsEditing}
            readOnly={role === 'STUDENT'}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={`w-full px-4 py-2 border rounded-lg transition-colors ${
              role === 'STUDENT'
                ? 'bg-cream/40 dark:bg-neutral-800/60 border-border-soft dark:border-neutral-700 text-gray-body dark:text-neutral-400 cursor-not-allowed font-medium'
                : 'bg-white dark:bg-[#242429] border-border-soft dark:border-neutral-700 text-ink dark:text-neutral-100 focus:outline-none focus:border-maroon focus:ring-1 focus:ring-maroon disabled:opacity-75 disabled:cursor-not-allowed'
            }`}
          />
          {role === 'STUDENT' && (
            <p className="text-xs text-gray-body/70 dark:text-neutral-500 mt-1">Official record — contact Admin to modify.</p>
          )}
        </div>
        
        {/* Roll Number (Student Only) */}
        {role === 'STUDENT' && (
          <div>
            <label className="block text-sm font-semibold text-gray-body dark:text-neutral-400 mb-1.5">Roll Number</label>
            <input
              type="text"
              disabled
              readOnly
              value={rollNumber}
              className="w-full px-4 py-2 bg-cream/40 dark:bg-neutral-800/60 border border-border-soft dark:border-neutral-700 rounded-lg text-gray-body dark:text-neutral-400 cursor-not-allowed font-medium"
            />
            <p className="text-xs text-gray-body/70 dark:text-neutral-500 mt-1">Official record — contact Admin to modify.</p>
          </div>
        )}

        {/* Password (visible in edit mode) */}
        {effectiveIsEditing && (
          <div className="p-4 rounded-xl bg-cream/30 dark:bg-neutral-800/40 border border-border-soft dark:border-neutral-700 space-y-2">
            <label className="block text-sm font-semibold text-ink dark:text-neutral-100">Change Password</label>
            <p className="text-xs text-gray-body dark:text-neutral-400">Enter a new password (min. 8 characters) or leave blank to keep your current password.</p>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter new password"
              className="w-full px-4 py-2 bg-white dark:bg-[#242429] text-ink dark:text-neutral-100 border border-border-soft dark:border-neutral-700 rounded-lg focus:outline-none focus:border-maroon focus:ring-1 focus:ring-maroon transition-colors placeholder:text-gray-body/40 dark:placeholder:text-neutral-500"
            />
          </div>
        )}

        {/* ── DEPARTMENT / SECTION (STUDENT ONLY) ── */}
        {role === 'STUDENT' && (
          <div className="space-y-5 pt-5 border-t border-border-soft dark:border-neutral-800">
            <div>
              <h3 className="text-lg font-serif font-bold text-ink dark:text-neutral-100">
                Your Class Details
              </h3>
              <p className="text-xs text-gray-body dark:text-neutral-400 mt-0.5">
                Update your class details to receive targeted announcements and quizzes.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-body dark:text-neutral-400 mb-1.5 uppercase tracking-wide">Batch</label>
                <select
                  disabled={role === 'STUDENT' && !effectiveIsEditing}
                  value={enrollBatchId}
                  onChange={(e) => { setEnrollBatchId(e.target.value); setEnrollDeptId(''); setEnrollSectionId(''); }}
                  className="w-full px-3 py-2 bg-white dark:bg-[#242429] text-ink dark:text-neutral-100 border border-border-soft dark:border-neutral-700 rounded-lg focus:outline-none focus:border-maroon focus:ring-1 focus:ring-maroon transition-colors text-sm font-semibold appearance-none disabled:opacity-75 disabled:cursor-not-allowed"
                >
                  <option value="">Select Batch…</option>
                  {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  {enrollBatchId && !batches.some(b => b.id === enrollBatchId) && (
                    <option value={enrollBatchId}>{user.department?.batch?.name || 'Current Batch'}</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-body dark:text-neutral-400 mb-1.5 uppercase tracking-wide">Department</label>
                <select
                  disabled={(role === 'STUDENT' && !effectiveIsEditing) || !enrollBatchId || (availableDepts.length === 0 && !enrollDeptId)}
                  value={enrollDeptId}
                  onChange={(e) => { setEnrollDeptId(e.target.value); setEnrollSectionId(''); }}
                  className="w-full px-3 py-2 bg-white dark:bg-[#242429] text-ink dark:text-neutral-100 border border-border-soft dark:border-neutral-700 rounded-lg focus:outline-none focus:border-maroon focus:ring-1 focus:ring-maroon transition-colors text-sm font-semibold appearance-none disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {!enrollBatchId ? 'Select a batch first' : availableDepts.length === 0 ? 'No departments' : 'Select Department…'}
                  </option>
                  {availableDepts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  {enrollDeptId && !availableDepts.some(d => d.id === enrollDeptId) && (
                    <option value={enrollDeptId}>{user.department?.name || 'Current Department'}</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-body dark:text-neutral-400 mb-1.5 uppercase tracking-wide">Section</label>
                <select
                  disabled={(role === 'STUDENT' && !effectiveIsEditing) || !enrollDeptId || (availableSections.length === 0 && !enrollSectionId)}
                  value={enrollSectionId}
                  onChange={(e) => setEnrollSectionId(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-[#242429] text-ink dark:text-neutral-100 border border-border-soft dark:border-neutral-700 rounded-lg focus:outline-none focus:border-maroon focus:ring-1 focus:ring-maroon transition-colors text-sm font-semibold appearance-none disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value={role === 'STUDENT' ? "" : "all"}>
                    {!enrollDeptId ? 'Select a department first' : (role === 'STUDENT' ? 'Select Section...' : 'All Sections')}
                  </option>
                  {availableSections.map(s => <option key={s.id} value={s.id}>Section {s.name}</option>)}
                  {enrollSectionId && enrollSectionId !== 'all' && !availableSections.some(s => s.id === enrollSectionId) && (
                    <option value={enrollSectionId}>Section {user.section?.name || enrollSectionId}</option>
                  )}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Save / Edit buttons (dev allowlist only) */}
        {canEditProfile && (
          <div className="pt-4 border-t border-border-soft dark:border-gray-800 flex gap-4">
            {effectiveIsEditing ? (
              <>
                <button onClick={handleSave} disabled={loading} className="px-6 py-2.5 bg-maroon hover:bg-maroon-deep text-white font-bold rounded-full transition-all text-sm disabled:opacity-50 shadow-sm">
                  {loading ? 'Saving…' : 'Save Changes'}
                </button>
                <button onClick={() => setIsEditing(false)} className="px-6 py-2.5 bg-cream dark:bg-neutral-800 hover:bg-cream-edge/60 dark:hover:bg-neutral-700 text-ink dark:text-neutral-200 border border-border-soft dark:border-neutral-700 font-bold rounded-full transition-all text-sm cursor-pointer">
                  Cancel
                </button>
              </>
            ) : (
              <button onClick={() => setIsEditing(true)} className="px-6 py-2.5 bg-maroon hover:bg-maroon-deep text-white font-bold rounded-full transition-all text-sm shadow-sm">
                Edit Profile
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
