'use client';

export function MaintenancePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-950 px-4">
      <div className="max-w-md w-full text-center">
        <div className="text-6xl mb-6">🔧</div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
          We&apos;ll Be Right Back
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-300 mb-6">
          Glide is currently down for scheduled maintenance. We&apos;re working hard to get things back up and running.
        </p>
        <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            This should only take a short while. Please check back soon.
          </p>
        </div>
        <p className="mt-8 text-xs text-gray-400 dark:text-gray-500">
          If you have any questions, reach out to our support team.
        </p>
      </div>
    </div>
  );
}
