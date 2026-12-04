import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { useAuthStore } from '../../store/useAuthStore';
import { Button } from '../../components/ui/Button';
import { RoleBadge } from '../../components/ui/RoleBadge';
import { CamplyMark } from '../../components/ui/CamplyMark';
import { PublicRegistrationRole } from '../../types';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  Briefcase,
  BookOpen
} from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { register } = useAuthStore();
  const [invitationToken] = useState(() =>
    new URLSearchParams(window.location.hash.slice(1)).get('invite') || ''
  );

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [role, setRole] = useState<PublicRegistrationRole>('STUDENT');

  // Step 2: Personal Info
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 3: Academic / Professional Info
  const [university, setUniversity] = useState('');
  const [faculty, setFaculty] = useState('');
  const [major, setMajor] = useState('');

  // Student specific
  const [studentId, setStudentId] = useState('');
  const [enrollmentYear, setEnrollmentYear] = useState('');
  const [expectedGraduationYear, setExpectedGraduationYear] = useState('');

  // Alumni specific
  const [alumniId, setAlumniId] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [currentCompany, setCurrentCompany] = useState('');
  const [currentPosition, setCurrentPosition] = useState('');

  // Lecturer specific
  const [department, setDepartment] = useState('');
  const [lecturerId, setLecturerId] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [registrationMessage, setRegistrationMessage] = useState('');
  const [hasAuthenticatedSession, setHasAuthenticatedSession] = useState(false);

  useEffect(() => {
    if (invitationToken) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, [invitationToken]);

  const handleNext = () => {
    setSubmitError(null);
    if (step === 1) setStep(2);
    else if (step === 2) {
      if (!fullName.trim() || !email.trim() || !password) {
        setSubmitError('Please fill in your full name, email, and password.');
        return;
      }
      if (password.length < 8) {
        setSubmitError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setSubmitError('Both password fields must match.');
        return;
      }
      setStep(3);
    } else if (step === 3) {
      if (!university.trim() || !faculty.trim()) {
        setSubmitError('Please fill in your university and faculty.');
        return;
      }
      if (role === 'STUDENT' && (!studentId.trim() || !enrollmentYear || !expectedGraduationYear)) {
        setSubmitError('Please fill in your student ID (NIM), enrollment year, and expected graduation year.');
        return;
      }
      if (role === 'ALUMNI' && (!alumniId.trim() || !graduationYear)) {
        setSubmitError('Please fill in your alumni ID/NIM and graduation year.');
        return;
      }
      if (role === 'LECTURER' && (!invitationToken || !lecturerId.trim() || !department.trim())) {
        setSubmitError('A valid invitation link, lecturer ID (NIDN/NIP), and department are required.');
        return;
      }
      void handleCompleteRegistration();
    }
  };

  const handleCompleteRegistration = async () => {
    setIsLoading(true);
    setSubmitError(null);
    try {
      const result = await register({
        full_name: fullName,
        email,
        password,
        role,
        invitationToken: role === 'LECTURER' ? invitationToken : undefined,
        university,
        faculty,
        major,
        student_id: role === 'STUDENT' ? studentId : undefined,
        alumni_id: role === 'ALUMNI' ? alumniId : undefined,
        enrollment_year: role === 'STUDENT' ? Number(enrollmentYear) : undefined,
        expected_graduation_year: role === 'STUDENT' ? Number(expectedGraduationYear) : undefined,
        graduation_year: role === 'ALUMNI' ? Number(graduationYear) : undefined,
        current_company: role === 'ALUMNI' ? currentCompany : undefined,
        current_position: role === 'ALUMNI' ? currentPosition : undefined,
        department: role === 'LECTURER' ? department : undefined,
        lecturer_id: role === 'LECTURER' ? lecturerId : undefined
      });

      if (!result.success) {
        setSubmitError(result.error || 'Unable to create your account.');
        return;
      }

      confetti({
        particleCount: 80,
        spread: 90,
        origin: { y: 0.6 }
      });

      setRegistrationMessage(result.message || 'Registration submitted and pending verification.');
      setHasAuthenticatedSession(Boolean(result.context));
      setStep(4);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to create your account.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-72px)] flex items-stretch">
      {/* Left Column: Editorial Banner */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#111111] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-20 -right-20 w-96 h-96 bg-[#7865F5]/10 rounded-full blur-3xl" />
        
        <div className="relative z-10">
          <Link to="/" className="mb-12 inline-flex items-center gap-2 transition-transform hover:scale-[1.03]">
            <CamplyMark className="h-10 w-[53px]" />
            <span className="text-xl font-extrabold tracking-[0.12em] text-white">CAMPLY</span>
          </Link>

          <div className="max-w-md">
            <h2 className="text-4xl font-extrabold tracking-tight text-white leading-tight mb-4">
              Join the Premier University Network.
            </h2>
            <p className="text-neutral-400 text-sm leading-relaxed mb-8">
              Verify your campus identity to unlock tailored networking, mentorship, career recommendations, and exclusive events.
            </p>

            {/* Role Cards preview */}
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-white">Student Account</h5>
                    <p className="text-[11px] text-neutral-400">Discover internships & campus events</p>
                  </div>
                </div>
                <RoleBadge role="STUDENT" size="sm" showDot={false} />
              </div>

              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-white">Alumni Account</h5>
                    <p className="text-[11px] text-neutral-400">Mentor students & publish opportunities</p>
                  </div>
                </div>
                <RoleBadge role="ALUMNI" size="sm" showDot={false} />
              </div>

              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-white">Lecturer Account</h5>
                    <p className="text-[11px] text-neutral-400">Academic events & student engagement</p>
                  </div>
                </div>
                <RoleBadge role="LECTURER" size="sm" showDot={false} />
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 pt-8 border-t border-white/10 text-xs text-neutral-400">
          <span>Official University Integration • End-to-End Privacy</span>
        </div>
      </div>

      {/* Right Column: Multi-Step Registration Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-white dark:bg-[#181A20]">
        <div className="w-full max-w-md">
          {/* Progress Indicator */}
          {step < 4 && (
            <div className="mb-8">
              <div className="flex items-center justify-between text-xs font-bold text-neutral-400 mb-2">
                <span>STEP {step} OF 3</span>
                <span>
                  {step === 1 && 'Select Account Role'}
                  {step === 2 && 'Personal Credentials'}
                  {step === 3 && 'Academic / Professional Details'}
                </span>
              </div>
              <div className="w-full h-1.5 bg-neutral-100 dark:bg-[#2C2F38] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#111111] dark:bg-[#8B7CFF] transition-all duration-300"
                  style={{ width: `${(step / 3) * 100}%` }}
                />
              </div>
            </div>
          )}

          {submitError && step > 1 && (
            <p role="alert" className="mb-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {submitError}
            </p>
          )}

          {/* STEP 1: CHOOSE ACCOUNT ROLE */}
          {step === 1 && (
            <div className="flex flex-col gap-6">
              <div>
                <h2 className="text-2xl font-extrabold text-[#111111] dark:text-white tracking-tight">
                  Choose Your Account Type
                </h2>
                <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                  Select your campus role. Admin accounts are managed by university administrators.
                </p>
              </div>

              <div className="flex flex-col gap-3">
                {/* Student */}
                <button
                  type="button"
                  aria-pressed={role === 'STUDENT'}
                  onClick={() => setRole('STUDENT')}
                  className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between ${
                    role === 'STUDENT'
                      ? 'border-[#111111] dark:border-[#8B7CFF] bg-neutral-50/80 dark:bg-[#20232B] shadow-xs ring-1 ring-[#111111] dark:ring-[#8B7CFF]'
                      : 'border-neutral-200 dark:border-[#2C2F38] hover:border-neutral-300 dark:hover:border-[#3E4252]'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-neutral-900 dark:text-white">Student</h4>
                        <RoleBadge role="STUDENT" size="sm" showDot={false} />
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">Currently enrolled undergraduate or postgraduate.</p>
                    </div>
                  </div>
                  <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                    role === 'STUDENT' ? 'border-[#111111] dark:border-[#8B7CFF] bg-[#111111] dark:bg-[#8B7CFF] text-white dark:text-[#101114]' : 'border-neutral-300 dark:border-[#3E4252]'
                  }`}>
                    {role === 'STUDENT' && <Check className="w-3 h-3" />}
                  </div>
                </button>

                {/* Alumni */}
                <button
                  type="button"
                  aria-pressed={role === 'ALUMNI'}
                  onClick={() => setRole('ALUMNI')}
                  className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between ${
                    role === 'ALUMNI'
                      ? 'border-[#111111] dark:border-[#8B7CFF] bg-neutral-50/80 dark:bg-[#20232B] shadow-xs ring-1 ring-[#111111] dark:ring-[#8B7CFF]'
                      : 'border-neutral-200 dark:border-[#2C2F38] hover:border-neutral-300 dark:hover:border-[#3E4252]'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-[#7865F5] dark:text-[#A99BFF] flex items-center justify-center">
                      <Briefcase className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-neutral-900 dark:text-white">Alumni</h4>
                        <RoleBadge role="ALUMNI" size="sm" showDot={false} />
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">Graduated alumnus working in industry or research.</p>
                    </div>
                  </div>
                  <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                    role === 'ALUMNI' ? 'border-[#111111] dark:border-[#8B7CFF] bg-[#111111] dark:bg-[#8B7CFF] text-white dark:text-[#101114]' : 'border-neutral-300 dark:border-[#3E4252]'
                  }`}>
                    {role === 'ALUMNI' && <Check className="w-3 h-3" />}
                  </div>
                </button>

                {/* Lecturer */}
                {invitationToken && (
                  <button
                    type="button"
                    aria-pressed={role === 'LECTURER'}
                    onClick={() => setRole('LECTURER')}
                    className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between ${
                      role === 'LECTURER'
                        ? 'border-[#111111] dark:border-[#8B7CFF] bg-neutral-50/80 dark:bg-[#20232B] shadow-xs ring-1 ring-[#111111] dark:ring-[#8B7CFF]'
                        : 'border-neutral-200 dark:border-[#2C2F38] hover:border-neutral-300 dark:hover:border-[#3E4252]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#16A36A] dark:text-emerald-400 flex items-center justify-center">
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-neutral-900 dark:text-white">Lecturer / Faculty</h4>
                          <RoleBadge role="LECTURER" size="sm" showDot={false} />
                        </div>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">Registration by institutional invitation.</p>
                      </div>
                    </div>
                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                      role === 'LECTURER' ? 'border-[#111111] dark:border-[#8B7CFF] bg-[#111111] dark:bg-[#8B7CFF] text-white dark:text-[#101114]' : 'border-neutral-300 dark:border-[#3E4252]'
                    }`}>
                      {role === 'LECTURER' && <Check className="w-3 h-3" />}
                    </div>
                  </button>
                )}
              </div>

              {submitError && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{submitError}</p>}

              <Button variant="primary" size="lg" onClick={handleNext} className="w-full">
                Continue to Personal Info
              </Button>
            </div>
          )}

          {/* STEP 2: PERSONAL INFORMATION */}
          {step === 2 && (
            <div className="flex flex-col gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-[#111111] dark:text-white tracking-tight">
                  Personal Information
                </h2>
                <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                  Enter your official name and role email address.
                </p>
              </div>

              <div>
                <label htmlFor="register-full-name" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Full Name *
                </label>
                <input
                  id="register-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Jordan Hayes"
                  className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#7865F5]"
                />
              </div>

              <div>
                <label htmlFor="register-email" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  University / Professional Email *
                </label>
                <input
                  id="register-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@university.edu"
                  className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#7865F5]"
                />
                <p className="mt-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  Use your institutional or professional email address. Role access is verified by an administrator.
                </p>
              </div>

              <div>
                <label htmlFor="register-password" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Create Password *
                </label>
                <div className="relative">
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full text-sm pl-3.5 pr-11 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white focus:outline-none focus:border-[#7865F5]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-neutral-500 transition-colors hover:text-[#7865F5] dark:hover:text-[#A99BFF]"
                  >
                    {showPassword ? (
                      <EyeOff aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <Eye aria-hidden="true" className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="register-confirm-password" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Confirm Password *
                </label>
                <input
                  id="register-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your password"
                  className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white focus:outline-none focus:border-[#7865F5]"
                />
              </div>

              <div className="flex items-center gap-3 pt-3">
                <Button variant="secondary" size="lg" onClick={() => setStep(1)} className="flex-1">
                  Back
                </Button>
                <Button variant="primary" size="lg" onClick={handleNext} className="flex-1">
                  Next Step
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: ACADEMIC / PROFESSIONAL DETAILS */}
          {step === 3 && (
            <div className="flex flex-col gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-[#111111] dark:text-white tracking-tight">
                  {role === 'STUDENT' && 'Academic Information'}
                  {role === 'ALUMNI' && 'Career & Graduation Info'}
                  {role === 'LECTURER' && 'Faculty & Department Info'}
                </h2>
                <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                  Fill in your role-specific verification details.
                </p>
              </div>

              <div>
                <label htmlFor="register-university" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  University Name *
                </label>
                <input
                  id="register-university"
                  type="text"
                  required
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white focus:outline-none focus:border-[#7865F5]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="register-faculty" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Faculty *
                  </label>
                  <input
                    id="register-faculty"
                    type="text"
                    required
                    value={faculty}
                    onChange={(e) => setFaculty(e.target.value)}
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white focus:outline-none focus:border-[#7865F5]"
                  />
                </div>
                <div>
                  <label htmlFor="register-major" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                    {role === 'LECTURER' ? 'Department *' : 'Major *'}
                  </label>
                  <input
                    id="register-major"
                    type="text"
                    required
                    value={role === 'LECTURER' ? department : major}
                    onChange={(e) =>
                      role === 'LECTURER' ? setDepartment(e.target.value) : setMajor(e.target.value)
                    }
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white focus:outline-none focus:border-[#7865F5]"
                  />
                </div>
              </div>

              {/* Student specific fields */}
              {role === 'STUDENT' && (
                <>
                  <div>
                    <label htmlFor="register-student-id" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Student ID (NPM / NIM)
                    </label>
                    <input
                      id="register-student-id"
                      type="text"
                      required
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white focus:outline-none focus:border-[#7865F5]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="register-enrollment-year" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                        Enrollment Year
                      </label>
                      <input
                        id="register-enrollment-year"
                        type="number"
                        value={enrollmentYear}
                        onChange={(e) => setEnrollmentYear(e.target.value)}
                        className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white focus:outline-none focus:border-[#7865F5]"
                      />
                    </div>
                    <div>
                      <label htmlFor="register-graduation-estimate" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                        Expected Graduation
                      </label>
                      <input
                        id="register-graduation-estimate"
                        type="number"
                        value={expectedGraduationYear}
                        onChange={(e) => setExpectedGraduationYear(e.target.value)}
                        className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white focus:outline-none focus:border-[#7865F5]"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Alumni specific fields */}
              {role === 'ALUMNI' && (
                <>
                  <div>
                    <label htmlFor="register-alumni-id" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Alumni ID or NIM *
                    </label>
                    <input
                      id="register-alumni-id"
                      type="text"
                      required
                      value={alumniId}
                      onChange={(e) => setAlumniId(e.target.value)}
                      className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white focus:outline-none focus:border-[#7865F5]"
                    />
                  </div>
                  <div>
                    <label htmlFor="register-graduation-year" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Graduation Year *
                    </label>
                    <input
                      id="register-graduation-year"
                      type="number"
                      required
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white focus:outline-none focus:border-[#7865F5]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="register-company" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                        Current Company
                      </label>
                      <input
                        id="register-company"
                        type="text"
                        value={currentCompany}
                        onChange={(e) => setCurrentCompany(e.target.value)}
                        className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white focus:outline-none focus:border-[#7865F5]"
                      />
                    </div>
                    <div>
                      <label htmlFor="register-position" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                        Professional Position
                      </label>
                      <input
                        id="register-position"
                        type="text"
                        value={currentPosition}
                        onChange={(e) => setCurrentPosition(e.target.value)}
                        className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white focus:outline-none focus:border-[#7865F5]"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Lecturer specific fields */}
              {role === 'LECTURER' && (
                <div>
                  <label htmlFor="register-lecturer-id" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Faculty / Lecturer ID (NIDN)
                  </label>
                  <input
                    id="register-lecturer-id"
                    type="text"
                    required
                    value={lecturerId}
                    onChange={(e) => setLecturerId(e.target.value)}
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] text-[#111111] dark:text-white focus:outline-none focus:border-[#7865F5]"
                  />
                </div>
              )}

              <div className="flex items-center gap-3 pt-3">
                <Button variant="secondary" size="lg" onClick={() => setStep(2)} className="flex-1">
                  Back
                </Button>
                <Button
                  variant="primary"
                  size="lg"
                  isLoading={isLoading}
                  onClick={handleNext}
                  className="flex-1"
                >
                  Create Account
                </Button>
              </div>
            </div>
          )}

          {/* STEP 4: SUCCESS CONFIRMATION */}
          {step === 4 && (
            <div className="text-center py-6 flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                <Check className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-extrabold text-[#111111] dark:text-white tracking-tight">
                Registration Submitted
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-2 max-w-xs mb-6">
                {registrationMessage}
                {hasAuthenticatedSession &&
                  ' Your role is pending institutional verification, so restricted features remain unavailable until approved.'}
              </p>
              <Button
                variant="primary"
                size="lg"
                onClick={() => navigate(hasAuthenticatedSession ? '/verification-status' : '/login')}
                icon={<ArrowRight className="w-4 h-4" />}
                className="w-full"
              >
                {hasAuthenticatedSession ? 'View verification status' : 'Return to sign in'}
              </Button>
            </div>
          )}

          {/* Bottom Link */}
          {step < 4 && (
            <p className="text-center text-xs text-neutral-500 dark:text-neutral-400 mt-6">
              Already have an account?{' '}
              <Link to="/login" className="text-neutral-900 dark:text-white font-bold hover:underline">
                Sign in instead
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

