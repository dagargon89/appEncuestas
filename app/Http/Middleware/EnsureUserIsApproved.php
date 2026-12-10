<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsApproved
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user instanceof User) {
            return $next($request);
        }

        if (! $user->isApproved()) {
            if ($request->expectsJson()) {
                abort(403, 'Tu cuenta aún no ha sido aprobada por un administrador.');
            }

            return redirect()->route('account.pending');
        }

        return $next($request);
    }
}
