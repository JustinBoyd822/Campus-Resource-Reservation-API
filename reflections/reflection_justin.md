# Reflection: Justin Boyd

## What I learned about backend development

Overall, what I learned was more interesting than I expected. I usually work with data, so backend development is compatible in a way that I like logically, but I know I will be sticking with data projects. Still, this class showed me how the pieces connect, and I think it will help me in the long run. The biggest thing I learned is that the simple parts are where I make the most mistakes. I had to come back and rework the same five files over and over, and the model files gave me the most trouble.

Documentation is the part that takes the most out of me compared to everything else. I would much rather focus on the technical challenge. I still know it matters, and I am getting more used to it as the course goes on. I also used to have a love-hate relationship with SQL, but that does not mean I can stop writing it, and I kept using it throughout the project. I also learned to validate input before hashing a password or touching the database, because bad requests should be rejected as cheaply as possible and MySQL should never see a value it cannot handle. I tried to keep smoothing out those fine details while working within the limits of the project given.

## What I learned about working with a shared codebase

I worked on this project by myself, and the only other person who looked at the repository was my instructor. I kept it open to him the whole time. I am usually private with my programming until a project is finished or turned in, so having it open while I was still working on it was new to me. I have gotten more used to it. It also made me keep the repository neat, with clear commit messages, a README, and testing notes, because someone else could look at it at any time.

Working with GitHub is fairly easy, and pulling code is simple. Pushing is where I struggle. I do push through GitHub, but I also copy and paste files by hand, because that tends to keep everything in my control. I know that is not ideal. Sometimes the version on GitHub was not the most up to date one, even when I was working on it, so I ended up copying from my main code folder instead. I use VS Code, and I have had some problems with Bash, so part of this may just be my setup right now.

Overall, Git is great. I just have some technical issues with my laptop, so I do love it for certain things.

## One technical challenge I solved

The biggest technical challenge was combining the resource lookup and the overlap check into one database query. When someone books a resource, the API has to answer two questions: does the resource exist, and is it already reserved during that time? At first these were separate queries before the insert, so every booking took three trips to the database. I wanted to cut out the middle step.

The hard part was getting one SQL statement to answer both questions. I select from the resources table, so a resource that does not exist returns no row, and I turn that into a 404. Then I use an `EXISTS` subquery to check for active reservations on that resource that overlap the new time window, which comes back as a single true or false value. Two windows overlap when an existing reservation starts before the new end time and ends after the new start time, so back-to-back bookings are still allowed. Now a successful booking takes two queries instead of three, and the feedback on that milestone pointed out the saved round trip.

A second challenge was designing the README so it was coherent. Writing it for someone else to read is very different from writing notes for myself, and it took a lot more out of me than the actual tasks themselves. The README has to put the setup steps in the order a new developer would need them, explain the environment variables and the database setup, and work on different systems, not just mine. That is what I tried to solidify in Milestone 8.

## One area I would improve with more time

I would improve my Git workflow. I want to push and pull cleanly instead of copying and pasting files, so the repository always has the latest version. I would also document as I go instead of leaving it for the end, since documentation is the part I put off the most.

## How this project represents my skills professionally

I have an older laptop that looks nicer but does not run programming tools very well, and I use Ubuntu on it for programming because it only has 8 GB of RAM. I check the code base there and make sure everything can run as lightweight as possible, while keeping it clear and safe. That is why resource management became such a big thing for me, and I like to make sure everything is set in stone. In this project that shows up in small choices, like a short list of dependencies, a limited database connection pool, queries that return only the columns they need, and one database query instead of two when a reservation is checked.

The most defining parts of this project are resource management, logging errors, and documentation. I may not enjoy documentation, but I try to notice the little things as much as I can, like clear error messages, consistent responses, and a README another developer could follow. That attention to detail is what I would want an employer to see.
