import NextAuth from "next-auth"

import GoogleProvider from "next-auth/providers/google"

import { safeAuthRedirect } from "@/lib/authRedirect"



const handler = NextAuth({

  // Secret is required for JWT strategy

  secret: process.env.NEXTAUTH_SECRET,

  // Increase timeout for Google OAuth discovery

  debug: process.env.NODE_ENV === 'development',

  // Add global timeout configuration

  maxAge: 60 * 60 * 24 * 7, // 7 days

  providers: [

    GoogleProvider({

      clientId: process.env.GOOGLE_CLIENT_ID,

      clientSecret: process.env.GOOGLE_CLIENT_SECRET,

      authorization: {

        params: {

          prompt: "consent",

          access_type: "offline",

          response_type: "code"

        }

      },

      httpOptions: {

        timeout: 15000, // 15 seconds timeout

      },

      issuer: "https://accounts.google.com",

      wellKnown: "https://accounts.google.com/.well-known/openid-configuration",

      client: {

        token_endpoint_auth_method: "client_secret_post",

      }

    })

  ],

  session: {

    strategy: "jwt"

  },

  callbacks: {

    async signIn({ account }) {

      // Always return true for Google to prevent AccessDenied. The actual
      // backend exchange happens in the jwt callback using account.id_token,
      // which the backend verifies against Google - nothing here needs to be
      // trusted, so no profile data is stashed on the user object anymore.

      return true;

    },

    async redirect({ url, baseUrl }) {

      // Only this app's own origin (lib/authRedirect.js)

      return safeAuthRedirect(url, baseUrl);

    },

    async jwt({ token, account, user }) {

      // Store provider info

      if (account) {

        token.provider = account.provider;

      }

      

      // Handle backend token exchange for Google. The backend verifies
      // account.id_token itself (signature, issuer, audience, email) rather
      // than trusting any profile fields we could send it - this call sends
      // nothing that isn't independently checkable by Google's own libraries
      // on the receiving end.

      if (account?.provider === "google" && account?.id_token) {

        try {

          const backendUrl = `${process.env.NEXT_PUBLIC_API_URL}/auth/oauth/google/callback`;



          const response = await fetch(backendUrl, {

            method: "POST",

            headers: {

              "Content-Type": "application/json",

            },

            body: JSON.stringify({ idToken: account.id_token })

          });



          if (response.ok) {

            const result = await response.json();

            

            if (result.success) {

              token.backendToken = result.data.token;

              token.backendUser = result.data.user;

              token.isNewUser = result.data.user.isNewUser;

            }

          }

        } catch (error) {

          // Silent error handling

        }

      }

      

      return token;

    },

    async session({ session, token }) {

      // Make backend token and user data available to client

      if (token.backendToken) {

        session.backendToken = token.backendToken;

      }

      if (token.backendUser) {

        session.backendUser = token.backendUser;

        // Include emailVerified status from backend user data

        session.backendUser.isEmailVerified = token.backendUser.isEmailVerified || false;

      }

      if (token.provider) {

        session.provider = token.provider;

      }

      if (token.isNewUser !== undefined) {

        session.isNewUser = token.isNewUser;

      }

      

      return session;

    }

  },

  pages: {

    signIn: "/login",

    error: "/login"

  },

  events: {

    async error(message) {

      // Silent error handling

    }

  }

})



export { handler as GET, handler as POST }

