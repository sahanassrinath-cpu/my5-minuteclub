CREATE POLICY "Users insert own question history"
ON public.question_history
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.challenges c
    WHERE c.id = question_history.challenge_id
      AND c.user_id = auth.uid()
  )
);